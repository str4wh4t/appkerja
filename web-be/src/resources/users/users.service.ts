import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, In, Not, SelectQueryBuilder } from 'typeorm';
import { assertNoForeignKeyViolation } from '../../common/assert-no-foreign-key-violation.js';
import {
  normalizeSocialHandle,
  socialHandleUrl,
  type SocialPlatform,
} from '../../common/social-profile.js';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { User, UserStatus } from './entities/index.js';
import {
  ADMIN_ROLE_CODE,
  Role,
  SUPERADMIN_ROLE_CODE,
} from '../roles/entities/role.entity.js';
import { RedisService } from '../../redis/redis.service.js';
import { UploadService } from '../../storage/upload.service.js';
import { FileUpload } from 'graphql-upload-ts';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { UserTenant } from '../tenants/entities/user-tenant.entity.js';
import { UserRole } from '../user-roles/entities/user-role.entity.js';
import { RolePermission } from '../permissions/entities/role-permission.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';
import { Unit } from '../units/entities/unit.entity.js';
import { UserMoveTenantInput } from './dto/user-move-tenant.input.js';
import { BlogPost } from '../blogs/blog-posts/entities/blog-post.entity.js';
import { PublicAuthor } from './dto/public-author.type.js';
import {
  activeRolePermissionCodes,
  isActiveSuperadmin,
  sortedUnitScopes,
} from '../auth/session-access.js';

/**
 * Role dan permission diisi manual menurut `activeTenantId`.
 * `user_role_scopes` tetap anak dari baris `user_roles`.
 * Jangan load `userRoles.user` (sirkular ke User).
 */
/** URL foto Google userinfo — hanya HTTPS. */
function googleProfilePictureUrl(raw?: string | null): string | undefined {
  const s = raw?.trim();
  if (!s || !/^https:\/\//i.test(s)) {
    return undefined;
  }
  return s;
}

export const USER_AUTH_LOAD_RELATIONS: string[] = ['status'];

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(UserStatus)
    private readonly userStatusRepository: Repository<UserStatus>,
    @InjectRepository(Role)
    private readonly roleRepository: Repository<Role>,
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
    @InjectRepository(UserTenant)
    private readonly userTenantRepository: Repository<UserTenant>,
    @InjectRepository(UserRole)
    private readonly userRoleRepository: Repository<UserRole>,
    @InjectRepository(RolePermission)
    private readonly rolePermissionRepository: Repository<RolePermission>,
    @InjectRepository(Unit)
    private readonly unitRepository: Repository<Unit>,
    @InjectRepository(BlogPost)
    private readonly blogPostRepository: Repository<BlogPost>,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly uploadService: UploadService,
  ) {}

  private resolveTenantId(tenantId?: string | null): string | null {
    if (!tenantId) {
      return null;
    }
    const normalized = String(tenantId).trim();
    return normalized.length > 0 ? normalized : null;
  }

  private async resolveDefaultTenantId(): Promise<string | null> {
    const tenant = await this.tenantRepository.findOne({
      where: { code: process.env.DEFAULT_TENANT_CODE || 'default' },
    });
    return tenant?.id ?? null;
  }

  async isSuperadmin(userId: string): Promise<boolean> {
    const role = await this.roleRepository.findOne({
      where: { code: SUPERADMIN_ROLE_CODE },
    });
    if (!role) {
      return false;
    }
    const assignment = await this.userRoleRepository.findOne({
      where: { userId, roleId: role.id },
    });
    return Boolean(assignment);
  }

  /**
   * Role, permission, dan daftar tenant untuk satu `activeTenantId`.
   * Penugasan superadmin ikut walau barisnya tersimpan di tenant lain.
   */
  async attachTenantScopedRoles(
    user: User,
    tenantId: string | null | undefined,
  ): Promise<User> {
    const activeTenantId = this.resolveTenantId(tenantId);
    if (!activeTenantId) {
      user.roles = [];
      user.tenants = [];
      user.userRoles = [];
      return user;
    }

    if (await this.isSuperadmin(user.id)) {
      user.tenants = await this.tenantRepository.find({
        where: { deletedAt: IsNull() },
        order: { createdAt: 'ASC' },
      });
    } else {
      const memberships = await this.userTenantRepository.find({
        where: { userId: user.id },
        relations: ['tenant'],
      });
      user.tenants = memberships
        .map((membership) => membership.tenant)
        .filter((tenant): tenant is Tenant => Boolean(tenant));
    }

    const assignments = await this.userRoleRepository.find({
      where: { userId: user.id, tenantId: activeTenantId },
      relations: ['role', 'userRoleScopes'],
    });
    const superadminRole = await this.roleRepository.findOne({
      where: { code: SUPERADMIN_ROLE_CODE },
    });
    if (superadminRole) {
      const superAssignment = await this.userRoleRepository.findOne({
        where: { userId: user.id, roleId: superadminRole.id },
        relations: ['role', 'userRoleScopes'],
      });
      if (
        superAssignment &&
        !assignments.some((row) => row.roleId === superadminRole.id)
      ) {
        assignments.push(superAssignment);
      }
    }
    assignments.sort((a, b) => {
      const at = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      const aTime = Number.isFinite(at) ? at : 0;
      const bTime = Number.isFinite(bt) ? bt : 0;
      if (aTime !== bTime) return aTime - bTime;
      return (a.id ?? 0) - (b.id ?? 0);
    });
    user.userRoles = assignments;

    const roleIds = assignments.map((row) => row.roleId);
    if (roleIds.length === 0) {
      user.roles = [];
      return user;
    }

    const rolePerms = await this.rolePermissionRepository.find({
      where: { tenantId: activeTenantId, roleId: In(roleIds) },
      relations: ['permission'],
    });
    const permsByRole = new Map<number, RolePermission[]>();
    for (const row of rolePerms) {
      const list = permsByRole.get(row.roleId) ?? [];
      list.push(row);
      permsByRole.set(row.roleId, list);
    }

    const scopeIds = [
      ...new Set(
        assignments.flatMap((row) =>
          sortedUnitScopes(row.userRoleScopes).map((scope) =>
            String(scope.scopeId),
          ),
        ),
      ),
    ];
    const unitLabels = new Map<string, string>();
    if (scopeIds.length > 0 && this.unitRepository) {
      const units = await this.unitRepository.find({
        where: { id: In(scopeIds) },
      });
      for (const unit of units) {
        const code = unit.code?.trim();
        const name = unit.name?.trim();
        unitLabels.set(
          unit.id,
          code && name ? `${code} — ${name}` : code || name || unit.id,
        );
      }
    }

    user.roles = assignments.flatMap((row) => {
      const role = row.role;
      if (!role) return [];
      role.permissions = (permsByRole.get(role.id) ?? [])
        .map((item) => item.permission)
        .filter((permission): permission is Permission => Boolean(permission));
      role.unitScopes = sortedUnitScopes(row.userRoleScopes).map((scope) => {
        const unitId = String(scope.scopeId);
        return { unitId, label: unitLabels.get(unitId) || unitId };
      });
      return [role];
    });

    return user;
  }

  async ensureTenantMembership(userId: string, tenantId: string): Promise<void> {
    const existing = await this.userTenantRepository.findOne({
      where: { userId, tenantId },
    });
    if (!existing) {
      await this.userTenantRepository.save(
        this.userTenantRepository.create({ userId, tenantId }),
      );
    }
  }

  async ensureRoleAssignment(
    userId: string,
    roleCode: string,
    tenantId: string,
  ): Promise<void> {
    const role = await this.roleRepository.findOne({ where: { code: roleCode } });
    if (!role) {
      throw new BadRequestException(
        `Role "${roleCode}" belum tersedia. Jalankan roles seeder terlebih dahulu.`,
      );
    }
    const existing = await this.userRoleRepository.findOne({
      where: { userId, roleId: role.id, tenantId },
    });
    if (!existing) {
      await this.userRoleRepository.save(
        this.userRoleRepository.create({ userId, roleId: role.id, tenantId }),
      );
    }
    await this.ensureTenantMembership(userId, tenantId);
    await this.invalidateUserCache(userId);
  }

  private applyTenantMembershipScope(
    qb: SelectQueryBuilder<User>,
    tenantId?: string | null,
  ): void {
    const activeTenantId = this.resolveTenantId(tenantId);
    if (!activeTenantId) {
      return;
    }
    qb.andWhere(
      `EXISTS (
        SELECT 1
        FROM "user_tenants" ut
        WHERE ut."userId" = "user"."id"
          AND ut."tenantId" = :tenantId
      )`,
      { tenantId: activeTenantId },
    );
  }

  /**
   * Sinkron avatar Google ke penyimpanan aplikasi dan kembalikan stored value terbaru.
   * Jika gagal unduh/upload, avatar lama dipertahankan.
   */
  private async syncGoogleAvatarToStorage(params: {
    userId: string;
    picture?: string | null;
    previousAvatarUrl?: string | null;
  }): Promise<string | null | undefined> {
    const googleAvatarUrl = googleProfilePictureUrl(params.picture);
    if (!googleAvatarUrl) {
      return undefined;
    }

    try {
      const storedAvatarUrl = await this.uploadService.saveAvatarFromExternalUrl(
        googleAvatarUrl,
        params.userId,
        { isPublicUpload: true },
      );
      const previous = String(params.previousAvatarUrl || '').trim();
      if (previous && previous !== storedAvatarUrl) {
        try {
          await this.uploadService.deleteStoredUploadByUrl(previous);
        } catch {
          // Best-effort cleanup; do not block login flow.
        }
      }
      return storedAvatarUrl;
    } catch {
      // Avoid blocking SSO login because avatar fetch/upload fails.
      return undefined;
    }
  }

  async findAll(tenantId?: string | null): Promise<User[]> {
    const qb = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.status', 'status')
      .where('user.deletedAt IS NULL');
    this.applyTenantMembershipScope(qb, tenantId);
    this.applyExcludeSuperadminUsers(qb);
    const rows = await qb.getMany();
    return Promise.all(
      rows.map((row) => this.attachTenantScopedRoles(row, tenantId)),
    );
  }

  async findAllPaginated(
    page: number = 1,
    limit: number = 10,
    search?: string,
    sortBy: string = 'createdAt',
    descending: boolean = true,
    roleIds?: number[],
    userStatusIds?: number[],
    tenantId?: string | null,
    isDeleted: boolean = false,
  ): Promise<{
    data: User[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  }> {
    const skip = (page - 1) * limit;

    // Build query builder for flexible search
    const queryBuilder = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.status', 'status');
    if (isDeleted) {
      queryBuilder.withDeleted().where('user.deletedAt IS NOT NULL');
    } else {
      queryBuilder.where('user.deletedAt IS NULL');
    }
    this.applyTenantMembershipScope(queryBuilder, tenantId);
    this.applyExcludeSuperadminUsers(queryBuilder);

    // Add search condition if provided
    if (search) {
      queryBuilder.andWhere(
        '(user.username ILIKE :search OR user.email ILIKE :search OR user.firstName ILIKE :search OR user.lastName ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    if (roleIds && roleIds.length > 0) {
      queryBuilder.andWhere(
        `EXISTS (
          SELECT 1
          FROM "user_roles" ur_filter
          WHERE ur_filter."userId" = "user"."id"
            AND ur_filter."roleId" IN (:...roleIds)
            ${tenantId ? 'AND ur_filter."tenantId" = :roleTenantId' : ''}
        )`,
        {
          roleIds,
          ...(tenantId ? { roleTenantId: this.resolveTenantId(tenantId) } : {}),
        },
      );
    }

    if (userStatusIds && userStatusIds.length > 0) {
      queryBuilder.andWhere('status.id IN (:...userStatusIds)', {
        userStatusIds,
      });
    }

    // Validate and set sortBy field (prevent SQL injection)
    const allowedSortFields = [
      'createdAt',
      'updatedAt',
      'username',
      'email',
      'firstName',
      'lastName',
    ];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const sortOrder = descending ? 'DESC' : 'ASC';

    // Get total count
    const total = await queryBuilder.getCount();

    // Get paginated data
    const rows = await queryBuilder
      .orderBy(`user.${sortField}`, sortOrder)
      .skip(skip)
      .take(limit)
      .getMany();
    const data = await Promise.all(
      rows.map((row) => this.attachTenantScopedRoles(row, tenantId)),
    );

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    };
  }

  async findOne(
    id: string,
    tenantId?: string | null,
    isDeleted = false,
    options?: { enforceMembership?: boolean },
  ): Promise<User | null> {
    const user = await this.userRepository.findOne({
      where: { id, deletedAt: isDeleted ? Not(IsNull()) : IsNull() },
      withDeleted: isDeleted,
      relations: ['status'],
    });
    if (!user) {
      return null;
    }
    const activeTenantId = this.resolveTenantId(tenantId);
    const enforce = options?.enforceMembership ?? Boolean(activeTenantId);
    if (enforce && activeTenantId && !(await this.isSuperadmin(user.id))) {
      const membership = await this.userTenantRepository.findOne({
        where: { userId: user.id, tenantId: activeTenantId },
      });
      if (!membership) {
        return null;
      }
    }
    return this.attachTenantScopedRoles(user, activeTenantId);
  }

  async findByEmail(
    email: string,
    tenantId?: string | null,
    isDeleted = false,
  ): Promise<User | null> {
    const user = await this.userRepository.findOne({
      where: { email, deletedAt: isDeleted ? Not(IsNull()) : IsNull() },
      withDeleted: isDeleted,
      relations: ['status'],
    });
    if (!user) {
      return null;
    }
    const activeTenantId = this.resolveTenantId(tenantId);
    if (activeTenantId && !(await this.isSuperadmin(user.id))) {
      const membership = await this.userTenantRepository.findOne({
        where: { userId: user.id, tenantId: activeTenantId },
      });
      if (!membership) {
        return null;
      }
    }
    return this.attachTenantScopedRoles(user, activeTenantId);
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { username, deletedAt: IsNull() },
      relations: USER_AUTH_LOAD_RELATIONS,
    });
  }

  async findPublicAuthorByUsername(
    username: string,
    tenantCode: string,
  ): Promise<PublicAuthor | null> {
    const normalizedUsername = String(username || '').trim();
    const normalizedTenantCode = String(tenantCode || '').trim();
    if (
      !normalizedTenantCode ||
      normalizedUsername.length < 3 ||
      normalizedUsername.length > 100 ||
      !/^[a-zA-Z0-9._-]+$/.test(normalizedUsername)
    ) {
      return null;
    }
    const tenant = await this.tenantRepository.findOne({
      where: { code: normalizedTenantCode, deletedAt: IsNull() },
      select: { id: true },
    });
    if (!tenant) return null;
    const user = await this.userRepository.findOne({
      where: { username: normalizedUsername, deletedAt: IsNull() },
    });
    if (!user) return null;
    const publishedCount = await this.blogPostRepository
      .createQueryBuilder('blog')
      .where('blog.tenantId = :tenantId', { tenantId: tenant.id })
      .andWhere('blog.authorUserId = :authorUserId', { authorUserId: user.id })
      .andWhere('blog.deletedAt IS NULL')
      .andWhere('blog.status = :status', { status: 'published' })
      .andWhere('(blog.publishedAt IS NULL OR blog.publishedAt <= :now)', {
        now: new Date(),
      })
      .getCount();
    if (publishedCount < 1) return null;
    const fullName = [user.firstName, user.lastName]
      .filter(Boolean)
      .join(' ')
      .trim();
    return {
      username: user.username,
      displayName: fullName || user.username || null,
      profileUrl: user.authorProfileUrl ?? null,
      bio: user.authorBio?.trim() || null,
      instagramUrl: socialHandleUrl('instagram', user.authorInstagramHandle),
      xUrl: socialHandleUrl('x', user.authorXHandle),
      facebookUrl: socialHandleUrl('facebook', user.authorFacebookHandle),
      youtubeUrl: socialHandleUrl('youtube', user.authorYouTubeHandle),
      tiktokUrl: socialHandleUrl('tiktok', user.authorTikTokHandle),
      avatarUrl: await this.uploadService.resolvePublicStableUploadUrl(
        user.avatarUrl,
      ),
    };
  }

  async findByUsernameOrEmail(usernameOrEmail: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: [
        { username: usernameOrEmail, deletedAt: IsNull() },
        { email: usernameOrEmail, deletedAt: IsNull() },
      ],
      relations: USER_AUTH_LOAD_RELATIONS,
    });
  }

  async findByGoogleId(googleId: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { googleId, deletedAt: IsNull() },
      relations: USER_AUTH_LOAD_RELATIONS,
    });
  }

  async create(
    userData: Partial<User> & { roleIds?: number[] },
    currentUser?: User,
    options?: { deferProfileCompletion?: boolean },
  ): Promise<User> {
    const targetTenantId =
      currentUser?.activeTenantId ?? (await this.resolveDefaultTenantId());
    if (!targetTenantId) {
      throw new BadRequestException(
        'Tenant default belum tersedia. Jalankan tenants seeder/migration.',
      );
    }

    // Extract roleIds before processing
    const roleIds = userData.roleIds;
    delete userData.roleIds; // Remove roleIds from userData before creating user

    await this.assertCallerMayGrantAdminRole(currentUser, roleIds, false);

    // Akun baru menunggu aktivasi melalui email manual. Tidak pernah memakai
    // password bersama atau nilai default dari environment.
    userData.password = await bcrypt.hash(randomBytes(48).toString('base64url'), 12);
    if (!options?.deferProfileCompletion) {
      userData.isEmailVerified = false;
    }

    // Set default status to 'active' if not provided
    if (!userData.statusId) {
      const activeStatus = await this.userStatusRepository.findOne({
        where: { code: 'active' },
      });
      if (activeStatus) {
        userData.statusId = activeStatus.id;
      }
    }

    if (!options?.deferProfileCompletion) {
      const ph = (userData.phone ?? '').toString().trim();
      if (!ph || ph.length < 8) {
        throw new BadRequestException(
          'Phone wajib diisi (minimal 8 karakter) untuk pendaftaran user.',
        );
      }
      userData.phone = ph;
      const fn = (userData.firstName ?? '').toString().trim();
      if (!fn) {
        throw new BadRequestException(
          'First name wajib diisi untuk pendaftaran user.',
        );
      }
      userData.firstName = fn;
      if (userData.completedAt === undefined || userData.completedAt === null) {
        (userData as Partial<User>).completedAt = new Date();
      }
    }

    const user = this.userRepository.create(userData);
    this.normalizeAuthorProfile(user);
    const savedUser = await this.userRepository.save(user);

    const existingMembership = await this.userTenantRepository.findOne({
      where: { userId: savedUser.id, tenantId: targetTenantId },
    });
    if (!existingMembership) {
      const membership = this.userTenantRepository.create({
        userId: savedUser.id,
        tenantId: targetTenantId,
      });
      await this.userTenantRepository.save(membership);
    }

    // Assign roles if provided
    if (roleIds && Array.isArray(roleIds) && roleIds.length > 0) {
      await this.assignRoles(savedUser.id, roleIds, targetTenantId, currentUser);
    }

    const result = await this.findOne(savedUser.id, targetTenantId);
    if (!result) {
      throw new Error('User not found after creation');
    }
    return result;
  }

  async update(
    id: string,
    userData: Partial<User> & { roleIds?: number[] },
    currentUser?: User,
    options?: { skipTenantMembershipForLookup?: boolean; allowSelf?: boolean },
  ): Promise<User | null> {
    if (!options?.allowSelf) {
      this.assertNotOwnUserRecord(
        currentUser,
        id,
        'You cannot update your own user record here. Use usersOwnUpdateProfile.',
      );
    }
    const lookupTenantId = options?.skipTenantMembershipForLookup
      ? null
      : currentUser?.activeTenantId;
    const targetUser = await this.findOne(id, lookupTenantId);
    if (!targetUser) {
      return null;
    }

    if (targetUser.status?.code === 'inactive') {
      throw new BadRequestException(
        'User dengan status inactive tidak dapat diupdate. Hanya boleh read atau delete.',
      );
    }

    // Business logic: Admin tidak bisa update superadmin
    if (
      currentUser &&
      this.actingAs(currentUser, 'admin') &&
      !this.actingAs(currentUser, 'superadmin')
    ) {
      if (this.hasRole(targetUser, 'superadmin')) {
        throw new ForbiddenException('Admin cannot update superadmin');
      }
    }

    // Extract roleIds before processing
    const roleIds = userData.roleIds;
    delete userData.roleIds; // Remove roleIds from userData before updating
    this.normalizeAuthorProfile(userData as User);

    if (userData.statusId !== undefined) {
      const nextStatus = await this.userStatusRepository.findOne({
        where: { id: Number(userData.statusId) },
      });
      if (!nextStatus) {
        throw new BadRequestException('Status tidak valid.');
      }
      if (nextStatus.code === 'inactive') {
        throw new BadRequestException(
          'Status inactive tidak boleh dipilih dari update user.',
        );
      }
    }

    const avatar = (userData as { avatar?: Promise<FileUpload> }).avatar;
    delete (userData as any).avatar;

    const touchesProfileScalars =
      (userData as Partial<User>).firstName !== undefined ||
      (userData as Partial<User>).lastName !== undefined ||
      (userData as Partial<User>).phone !== undefined;
    if (touchesProfileScalars) {
      const ph = (userData.phone ?? '').toString().trim();
      if (!ph || ph.length < 8) {
        throw new BadRequestException(
          'Phone wajib diisi (minimal 8 karakter) saat memperbarui data profil.',
        );
      }
      (userData as Partial<User>).phone = ph;

      let effectiveFirst = (targetUser.firstName ?? '').toString().trim();
      if ((userData as Partial<User>).firstName !== undefined) {
        const patched = ((userData as Partial<User>).firstName ?? '').toString().trim();
        (userData as Partial<User>).firstName = patched.length > 0 ? patched : null;
        effectiveFirst = patched;
      }
      if (!effectiveFirst) {
        throw new BadRequestException(
          'First name wajib diisi (minimal 1 karakter) saat memperbarui data profil.',
        );
      }
    }

    // Prevent updating immutable identity fields
    delete (userData as any).username;
    delete (userData as any).email;
    delete (userData as any).googleId;

    // Password tidak boleh diupdate dari mutation usersUpdate.
    delete (userData as any).password;

    let uploadedAvatarUrl: string | null = null;
    if (avatar) {
      const file = await avatar;
      uploadedAvatarUrl = await this.uploadService.saveAvatarFromUpload(
        file,
        id,
        { isPublicUpload: false },
      );
      (userData as any).avatarUrl = uploadedAvatarUrl;
    }

    try {
      await this.userRepository.update(id, userData);
    } catch (err) {
      if (uploadedAvatarUrl) {
        try {
          await this.uploadService.deleteStoredUploadByUrl(uploadedAvatarUrl);
        } catch {
          /* best effort */
        }
      }
      throw err;
    }

    // Update roles if provided
    if (roleIds && Array.isArray(roleIds)) {
      const roleTenantId =
        this.resolveTenantId(lookupTenantId) ??
        this.resolveTenantId(currentUser?.activeTenantId);
      if (!roleTenantId) {
        throw new BadRequestException('tenantId wajib diisi untuk assign role');
      }
      await this.assignRoles(id, roleIds, roleTenantId, currentUser);
    }

    await this.invalidateUserCache(id);
    return this.findOne(id, lookupTenantId);
  }

  /**
   * Self profile update: only the authenticated user's row (currentUser.id).
   * Does not use permission checks beyond JWT; delegates to `update` for field sanitization.
   * Avatar diubah lewat `updateOwnAvatar`.
   */
  async updateOwnProfile(
    currentUser: User,
    input: {
      firstName: string;
      lastName?: string | null;
      phone?: string | null;
      authorProfileUrl?: string | null;
      authorBio?: string | null;
      authorInstagramHandle?: string | null;
      authorXHandle?: string | null;
      authorFacebookHandle?: string | null;
      authorYouTubeHandle?: string | null;
      authorTikTokHandle?: string | null;
    },
  ): Promise<User | null> {
    const phoneTrimmed = (input.phone ?? '').toString().trim();
    if (!phoneTrimmed || phoneTrimmed.length < 8) {
      throw new BadRequestException(
        'Phone wajib diisi (minimal 8 karakter) untuk memperbarui profil.',
      );
    }

    const firstTrimmed = (input.firstName ?? '').toString().trim();
    if (!firstTrimmed) {
      throw new BadRequestException(
        'First name wajib diisi (minimal 1 karakter) untuk memperbarui profil.',
      );
    }

    const payload: Partial<User> = {
      phone: phoneTrimmed,
      firstName: firstTrimmed,
    };
    for (const key of ['authorProfileUrl', 'authorBio', 'authorInstagramHandle', 'authorXHandle', 'authorFacebookHandle', 'authorYouTubeHandle', 'authorTikTokHandle'] as const) {
      if (input[key] !== undefined) (payload as any)[key] = input[key];
    }
    if (input.lastName !== undefined) {
      if (input.lastName === null) {
        payload.lastName = null;
      } else {
        const trimmed = String(input.lastName).trim();
        payload.lastName = trimmed.length > 0 ? trimmed : null;
      }
    }
    // Own row by id: do not scope findOne by tenant — membership can be missing/out of sync while JWT still has activeTenantId.
    return this.update(currentUser.id, payload, currentUser, {
      skipTenantMembershipForLookup: true,
      allowSelf: true,
    });
  }

  private normalizeAuthorProfile(user: User): void {
    for (const key of ['authorProfileUrl', 'authorBio'] as const) {
      if (user[key] !== undefined) (user as any)[key] = String(user[key] ?? '').trim() || null;
    }
    if (user.authorBio && user.authorBio.length > 500) {
      throw new BadRequestException('Author bio must be at most 500 characters.');
    }
    const socialFields: Array<{ field: keyof User; platform: SocialPlatform }> = [
      { field: 'authorInstagramHandle', platform: 'instagram' },
      { field: 'authorXHandle', platform: 'x' },
      { field: 'authorFacebookHandle', platform: 'facebook' },
      { field: 'authorYouTubeHandle', platform: 'youtube' },
      { field: 'authorTikTokHandle', platform: 'tiktok' },
    ];
    for (const { field, platform } of socialFields) {
      if (user[field] !== undefined) {
        (user as any)[field] = normalizeSocialHandle(user[field], platform);
      }
    }
  }

  /**
   * Ganti avatar user yang sedang login; `userId` dari JWT saja.
   */
  async updateOwnAvatar(
    currentUser: User,
    file: FileUpload,
    isPublicUpload: boolean,
  ): Promise<User | null> {
    const targetUser = await this.findOne(currentUser.id, null);
    if (!targetUser) {
      return null;
    }
    const previousUrl = targetUser.avatarUrl;
    let uploadedAvatarUrl: string | null = null;
    try {
      uploadedAvatarUrl = await this.uploadService.saveAvatarFromUpload(
        file,
        currentUser.id,
        { isPublicUpload },
      );
      await this.userRepository.update(currentUser.id, {
        avatarUrl: uploadedAvatarUrl,
      });
      if (previousUrl && previousUrl !== uploadedAvatarUrl) {
        try {
          await this.uploadService.deleteStoredUploadByUrl(previousUrl);
        } catch {
          /* best effort */
        }
      }
      await this.invalidateUserCache(currentUser.id);
      return this.findOne(currentUser.id, null);
    } catch (err) {
      if (uploadedAvatarUrl) {
        try {
          await this.uploadService.deleteStoredUploadByUrl(uploadedAvatarUrl);
        } catch {
          /* best effort */
        }
      }
      throw err;
    }
  }

  /**
   * Hapus avatar user yang sedang login (penyimpanan + kolom `avatarUrl`).
   */
  async deleteOwnAvatar(currentUser: User): Promise<User | null> {
    const targetUser = await this.findOne(currentUser.id, null);
    if (!targetUser) {
      return null;
    }
    const previousUrl = targetUser.avatarUrl;
    if (!previousUrl) {
      return targetUser;
    }
    try {
      await this.uploadService.deleteStoredUploadByUrl(previousUrl);
    } catch {
      /* best effort */
    }
    await this.userRepository.update(currentUser.id, { avatarUrl: null });
    await this.invalidateUserCache(currentUser.id);
    return this.findOne(currentUser.id, null);
  }

  /** Printable ASCII symbols allowed to satisfy “must contain a symbol”. */
  private static readonly NEW_PASSWORD_SYMBOL_RE =
    /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/;

  /**
   * New password for self-service change: min 8 chars, at least one digit, one symbol.
   */
  private assertNewPasswordPolicy(newPassword: string): void {
    if (newPassword.length < 8) {
      throw new BadRequestException(
        'New password must be at least 8 characters',
      );
    }
    if (!/[0-9]/.test(newPassword)) {
      throw new BadRequestException(
        'New password must contain at least one number',
      );
    }
    if (!UsersService.NEW_PASSWORD_SYMBOL_RE.test(newPassword)) {
      throw new BadRequestException(
        'New password must contain at least one symbol',
      );
    }
  }

  /**
   * Self-service password change (local accounts only; SSO-linked users cannot use this).
   */
  async changeOwnPassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.userRepository.findOne({
      where: { id: userId, deletedAt: IsNull() },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.googleId) {
      throw new BadRequestException(
        'Password cannot be changed for accounts registered via SSO.',
      );
    }
    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      throw new BadRequestException('Current password is incorrect');
    }
    this.assertNewPasswordPolicy(newPassword);
    if (currentPassword === newPassword) {
      throw new BadRequestException(
        'New password must differ from the current password',
      );
    }
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
    await this.userRepository.update(userId, { password: hashedPassword });
    await this.invalidateUserCache(userId);
  }

  async remove(id: string, currentUser?: User): Promise<void> {
    this.assertNotOwnUserRecord(
      currentUser,
      id,
      'You cannot delete your own user record.',
    );
    const targetUser = await this.findOne(id, currentUser?.activeTenantId);
    if (!targetUser) {
      return;
    }

    // Business logic: Admin hanya bisa delete non-admin users
    if (
      currentUser &&
      this.actingAs(currentUser, 'admin') &&
      !this.actingAs(currentUser, 'superadmin')
    ) {
      // Cek jika targetUser memiliki role admin atau superadmin
      if (
        this.hasRole(targetUser, 'admin') ||
        this.hasRole(targetUser, 'superadmin')
      ) {
        throw new ForbiddenException('Admin can only delete non-admin users');
      }
    }

    // Soft delete
    await this.userRepository.softDelete(id);
    await this.invalidateUserCache(id);
  }

  async restore(id: string, currentUser?: User): Promise<User | null> {
    this.assertNotOwnUserRecord(
      currentUser,
      id,
      'You cannot restore your own user record.',
    );
    const qb = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.status', 'status')
      .where('user.id = :id', { id })
      .withDeleted();
    this.applyTenantMembershipScope(qb, currentUser?.activeTenantId ?? null);
    this.applyExcludeSuperadminUsers(qb);
    const loaded = await qb.getOne();
    if (!loaded || !loaded.deletedAt) {
      return loaded && !loaded.deletedAt
        ? this.findOne(id, currentUser?.activeTenantId)
        : null;
    }
    const target = await this.attachTenantScopedRoles(
      loaded,
      currentUser?.activeTenantId,
    );

    if (
      currentUser &&
      this.actingAs(currentUser, 'admin') &&
      !this.actingAs(currentUser, 'superadmin')
    ) {
      if (this.hasRole(target, 'admin') || this.hasRole(target, 'superadmin')) {
        throw new ForbiddenException('Admin can only restore non-admin users');
      }
    }

    await this.userRepository.restore(id);
    await this.invalidateUserCache(id);
    return this.findOne(id, currentUser?.activeTenantId);
  }

  /**
   * Hapus permanen user yang **sudah** soft-deleted. Baris pivot dengan ON DELETE CASCADE ikut DB.
   */
  async forceDelete(id: string, currentUser?: User): Promise<void> {
    this.assertNotOwnUserRecord(
      currentUser,
      id,
      'You cannot force-delete your own user record.',
    );
    const qb = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.status', 'status')
      .where('user.id = :id', { id })
      .withDeleted();
    this.applyTenantMembershipScope(qb, currentUser?.activeTenantId ?? null);
    this.applyExcludeSuperadminUsers(qb);
    const loaded = await qb.getOne();
    const target = loaded
      ? await this.attachTenantScopedRoles(loaded, currentUser?.activeTenantId)
      : null;
    if (!target) {
      throw new NotFoundException('User tidak ditemukan');
    }
    if (!target.deletedAt) {
      throw new BadRequestException(
        'Penghapusan permanen hanya untuk user yang sudah di-soft-delete.',
      );
    }
    if (
      currentUser &&
      this.actingAs(currentUser, 'admin') &&
      !this.actingAs(currentUser, 'superadmin')
    ) {
      if (this.hasRole(target, 'admin') || this.hasRole(target, 'superadmin')) {
        throw new ForbiddenException(
          'Admin can only force-delete non-admin users',
        );
      }
    }
    if (target.avatarUrl) {
      try {
        await this.uploadService.deleteStoredUploadByUrl(target.avatarUrl);
      } catch {
        /* best effort */
      }
    }
    try {
      await this.userRepository
        .createQueryBuilder()
        .delete()
        .from(User)
        .where('id = :id', { id })
        .execute();
    } catch (err) {
      assertNoForeignKeyViolation(err);
    }
    await this.invalidateUserCache(id);
  }

  async getPasswordResetTarget(id: string, currentUser: User): Promise<User> {
    const tenantId = currentUser.activeTenantId;
    if (!tenantId) throw new BadRequestException('Tenant context is required.');
    if (id === currentUser.id) {
      throw new ForbiddenException('Use the password reset link for your own account.');
    }
    const targetUser = await this.findOne(id, tenantId);
    if (!targetUser) throw new NotFoundException('User not found');
    if (
      this.actingAs(currentUser, 'admin') &&
      !this.actingAs(currentUser, SUPERADMIN_ROLE_CODE) &&
      (this.hasRole(targetUser, 'admin') || this.hasRole(targetUser, SUPERADMIN_ROLE_CODE))
    ) {
      throw new ForbiddenException('Admin can only reset passwords for non-admin users');
    }
    return targetUser;
  }

  async assignRoles(
    userId: string,
    roleIds: number[],
    tenantId?: string | null,
    currentUser?: User,
  ): Promise<User | null> {
    const activeTenantId = this.resolveTenantId(tenantId);
    if (!activeTenantId) {
      throw new BadRequestException('tenantId wajib diisi untuk assign role');
    }
    this.assertNotOwnUserRecord(
      currentUser,
      userId,
      'You cannot change your own roles.',
    );
    const user = await this.findOne(userId, activeTenantId, false, {
      enforceMembership: false,
    });
    if (!user) {
      return null;
    }

    const uniqueRoleIds = [...new Set(roleIds ?? [])];
    if (uniqueRoleIds.length) {
      const roles = await this.roleRepository.find({
        where: { id: In(uniqueRoleIds) },
      });
      if (roles.length !== uniqueRoleIds.length) {
        throw new BadRequestException('Satu atau lebih role id tidak valid');
      }
    }
    await this.assertSuperadminNotNewlyAssigned(uniqueRoleIds, user);
    const callerIsSuperadmin = this.actingAs(
      currentUser,
      SUPERADMIN_ROLE_CODE,
    );
    await this.assertCallerMayGrantAdminRole(
      currentUser,
      uniqueRoleIds,
      this.hasRole(user, ADMIN_ROLE_CODE),
    );

    const superadminRole = await this.roleRepository.findOne({
      where: { code: SUPERADMIN_ROLE_CODE },
    });
    const adminRole = await this.roleRepository.findOne({
      where: { code: ADMIN_ROLE_CODE },
    });
    const preserveAdminRole = Boolean(adminRole && !callerIsSuperadmin);
    const keepRoleIds = uniqueRoleIds.filter((roleId) => {
      if (superadminRole && roleId === superadminRole.id) return false;
      if (preserveAdminRole && adminRole && roleId === adminRole.id) return false;
      return true;
    });
    const existing = await this.userRoleRepository.find({
      where: { userId, tenantId: activeTenantId },
    });
    for (const row of existing) {
      if (superadminRole && row.roleId === superadminRole.id) {
        continue;
      }
      if (preserveAdminRole && adminRole && row.roleId === adminRole.id) {
        continue;
      }
      await this.userRoleRepository.delete({ id: row.id });
    }
    for (const roleId of keepRoleIds) {
      await this.userRoleRepository.save(
        this.userRoleRepository.create({
          userId,
          roleId,
          tenantId: activeTenantId,
        }),
      );
    }
    await this.ensureTenantMembership(userId, activeTenantId);
    await this.invalidateUserCache(userId);
    return this.findOne(userId, activeTenantId, false, {
      enforceMembership: false,
    });
  }

  /**
   * Pindahkan user dari tenant sesi ke tenant tujuan.
   * Hanya role sesi superadmin. Sumber adalah `activeTenantId` pemanggil.
   * Tujuan harus tenant yang belum dimiliki user.
   * `removeSourceTenant` default true: keanggotaan, role, dan scope unit sumber dihapus.
   * Role tujuan diisi oleh `roleIds`. Scope unit tidak dipilih di langkah ini.
   */
  async moveTenant(
    input: UserMoveTenantInput,
    currentUser: User,
  ): Promise<User | null> {
    if (!isActiveSuperadmin(currentUser)) {
      throw new ForbiddenException(
        'Only a superadmin can move a user to another tenant.',
      );
    }

    const sourceTenantId = this.resolveTenantId(currentUser.activeTenantId);
    if (!sourceTenantId) {
      throw new BadRequestException(
        'Tenant context is required. Please select active tenant first.',
      );
    }

    this.assertNotOwnUserRecord(
      currentUser,
      input.userId,
      'You cannot move your own user record.',
    );

    const destinationTenantId = this.resolveTenantId(input.destinationTenantId);
    if (!destinationTenantId) {
      throw new BadRequestException('Destination tenant is required.');
    }
    if (destinationTenantId === sourceTenantId) {
      throw new BadRequestException(
        'Destination tenant must be different from the current tenant.',
      );
    }

    const uniqueRoleIds = [...new Set(input.roleIds ?? [])];
    if (uniqueRoleIds.length === 0) {
      throw new BadRequestException('At least one role is required.');
    }

    const destination = await this.tenantRepository.findOne({
      where: { id: destinationTenantId, deletedAt: IsNull() },
    });
    if (!destination) {
      throw new NotFoundException('Destination tenant not found.');
    }

    const targetUser = await this.findOne(input.userId, sourceTenantId);
    if (!targetUser) {
      throw new NotFoundException('User not found');
    }
    if (
      (await this.isSuperadmin(targetUser.id)) ||
      this.hasRole(targetUser, SUPERADMIN_ROLE_CODE)
    ) {
      throw new ForbiddenException('Cannot move a superadmin user.');
    }

    const sourceMembership = await this.userTenantRepository.findOne({
      where: { userId: targetUser.id, tenantId: sourceTenantId },
    });
    if (!sourceMembership) {
      throw new NotFoundException('User not found');
    }

    const existingDestinationMembership =
      await this.userTenantRepository.findOne({
        where: { userId: targetUser.id, tenantId: destinationTenantId },
      });
    if (existingDestinationMembership) {
      throw new BadRequestException(
        'User already belongs to the destination tenant.',
      );
    }

    const roles = await this.roleRepository.find({
      where: { id: In(uniqueRoleIds) },
    });
    if (roles.length !== uniqueRoleIds.length) {
      throw new BadRequestException('Satu atau lebih role id tidak valid');
    }
    await this.assertSuperadminNotNewlyAssigned(uniqueRoleIds, targetUser);

    const removeSourceTenant = input.removeSourceTenant !== false;

    await this.userRepository.manager.transaction(async (manager) => {
      const userTenantRepo = manager.getRepository(UserTenant);
      const userRoleRepo = manager.getRepository(UserRole);

      const destinationMembership = await userTenantRepo.findOne({
        where: { userId: targetUser.id, tenantId: destinationTenantId },
      });
      if (destinationMembership) {
        throw new BadRequestException(
          'User already belongs to the destination tenant.',
        );
      }
      await userTenantRepo.save(
        userTenantRepo.create({
          userId: targetUser.id,
          tenantId: destinationTenantId,
        }),
      );

      await userRoleRepo.delete({
        userId: targetUser.id,
        tenantId: destinationTenantId,
      });
      for (const roleId of uniqueRoleIds) {
        await userRoleRepo.save(
          userRoleRepo.create({
            userId: targetUser.id,
            roleId,
            tenantId: destinationTenantId,
          }),
        );
      }

      if (removeSourceTenant) {
        await userRoleRepo.delete({
          userId: targetUser.id,
          tenantId: sourceTenantId,
        });
        await userTenantRepo.delete({
          userId: targetUser.id,
          tenantId: sourceTenantId,
        });
      }

      const remaining = await userTenantRepo.count({
        where: { userId: targetUser.id },
      });
      if (remaining < 1) {
        throw new BadRequestException(
          'A user must belong to at least one tenant.',
        );
      }
    });

    await this.invalidateUserCache(targetUser.id);
    return this.findOne(targetUser.id, destinationTenantId, false, {
      enforceMembership: false,
    });
  }

  async createFromGoogle(googleUser: {
    googleId: string;
    email: string;
    firstName?: string;
    lastName?: string;
  }): Promise<User> {
    const defaultPassword =
      this.configService.get<string>('app.userPasswordDefault') ||
      'ChangeMe123!';
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(defaultPassword, saltRounds);

    const activeStatus = await this.userStatusRepository.findOne({
      where: { code: 'active' },
    });

    // Generate username from email (before @)
    const username = googleUser.email.split('@')[0];

    const userData = {
      googleId: googleUser.googleId,
      email: googleUser.email,
      username: username,
      password: hashedPassword,
      firstName: googleUser.firstName || null,
      lastName: googleUser.lastName || null,
      statusId: activeStatus?.id || 1,
      isEmailVerified: true,
    };

    const user = this.userRepository.create(userData);
    return this.userRepository.save(user);
  }

  private async buildUniqueUsername(base: string): Promise<string> {
    let candidate = base || `user${Date.now()}`;
    let suffix = 0;
    // Batas aman untuk menghindari loop tidak terbatas.
    while (suffix < 1000) {
      const exists = await this.userRepository.findOne({
        where: { username: candidate },
      });
      if (!exists) return candidate;
      suffix += 1;
      candidate = `${base}${suffix}`;
    }
    return `${base}${Date.now()}`;
  }

  /**
   * Onboarding SSO (eksternal): set phone, username (konfirmasi), dan `completedAt`.
   */
  async completeSsoOnboarding(
    userId: string,
    input: {
      firstName: string;
      lastName?: string | null;
      username: string;
      phone: string;
    },
  ): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new BadRequestException('User tidak ditemukan.');
    }
    if (!user.googleId?.trim()) {
      throw new BadRequestException('Bukan akun Google.');
    }
    if (user.completedAt) {
      throw new BadRequestException('Onboarding sudah diselesaikan.');
    }

    const firstName = input.firstName.trim();
    if (!firstName) {
      throw new BadRequestException('First name wajib diisi.');
    }
    if (firstName.length > 255) {
      throw new BadRequestException('First name terlalu panjang.');
    }

    const lastNameRaw = input.lastName;
    const lastName =
      lastNameRaw === undefined || lastNameRaw === null
        ? null
        : String(lastNameRaw).trim() || null;
    if (lastName && lastName.length > 255) {
      throw new BadRequestException('Last name terlalu panjang.');
    }

    const phone = input.phone.trim();
    if (phone.length < 8 || phone.length > 20) {
      throw new BadRequestException('Nomor telepon harus 8–20 karakter.');
    }
    if (!/^\+?[0-9][0-9\s-]{7,19}$/.test(phone)) {
      throw new BadRequestException('Nomor telepon tidak valid.');
    }

    const username = input.username.trim();
    if (username.length < 3 || username.length > 100) {
      throw new BadRequestException('Username harus 3–100 karakter.');
    }
    if (!/^[a-zA-Z0-9._-]+$/.test(username)) {
      throw new BadRequestException(
        'Username hanya boleh huruf, angka, titik, garis bawah, dan tanda hubung.',
      );
    }

    if (username !== user.username) {
      const taken = await this.userRepository.findOne({ where: { username } });
      if (taken) {
        throw new BadRequestException('Username sudah dipakai.');
      }
    }

    const activeStatus = await this.getStatusByCode('active');
    if (!activeStatus) {
      throw new BadRequestException(
        'Status active tidak ditemukan. Jalankan seeder user statuses.',
      );
    }

    await this.userRepository.update(userId, {
      firstName,
      lastName,
      username,
      phone,
      statusId: activeStatus.id,
      completedAt: new Date(),
      lastLoginAt: new Date(),
    });
    await this.invalidateUserCache(userId);
  }

  async syncFromGoogle(profile: {
    googleId: string;
    email: string;
    firstName?: string;
    lastName?: string;
    isEmailVerified?: boolean;
    hostedDomain?: string;
    picture?: string | null;
  }): Promise<{ user: User; created: boolean }> {
    const defaultPassword =
      this.configService.get<string>('app.userPasswordDefault') ||
      'ChangeMe123!';

    const existingByGoogleId = await this.findByGoogleId(profile.googleId);
    const existingByEmail = existingByGoogleId
      ? null
      : await this.findByEmail(profile.email);
    if (existingByEmail) {
      if (!profile.isEmailVerified) {
        throw new ForbiddenException(
          'Verify this email address before linking it to an existing account.',
        );
      }
      if (existingByEmail.googleId) {
        throw new ForbiddenException('Unable to link this Google account.');
      }
      // Claim only an unlinked, unchanged account. Concurrent first-time
      // sign-ins must not replace another Google subject's binding.
      const link = await this.userRepository.update(
        {
          id: existingByEmail.id,
          email: profile.email,
          googleId: IsNull(),
          deletedAt: IsNull(),
        },
        { googleId: profile.googleId },
      );
      if (link.affected !== 1) {
        throw new ForbiddenException('Unable to link this Google account.');
      }
    }
    let user = existingByGoogleId || existingByEmail;

    if (!user) {
      const baseUsername = profile.email.split('@')[0]?.trim() || 'user';
      const username = await this.buildUniqueUsername(baseUsername);
      const inactiveStatus = await this.getStatusByCode('inactive');
      if (!inactiveStatus) {
        throw new BadRequestException(
          'Status inactive tidak ditemukan. Jalankan seeder user statuses.',
        );
      }
      user = await this.create(
        {
          username,
          email: profile.email,
          password: defaultPassword,
          firstName: profile.firstName || null,
          lastName: profile.lastName || null,
          // Keep using existing identity column for external SSO subject.
          googleId: profile.googleId,
          statusId: inactiveStatus.id,
          isEmailVerified: profile.isEmailVerified ?? true,
        },
        undefined,
        { deferProfileCompletion: true },
      );

      const syncedAvatarUrl = await this.syncGoogleAvatarToStorage({
        userId: user.id,
        picture: profile.picture,
        previousAvatarUrl: user.avatarUrl,
      });
      if (syncedAvatarUrl) {
        await this.userRepository.update(user.id, { avatarUrl: syncedAvatarUrl });
        await this.invalidateUserCache(user.id);
        const freshUser = await this.findOne(user.id);
        if (freshUser) {
          return { user: freshUser, created: true };
        }
      }
      return { user, created: true };
    }

    const syncedAvatarUrl = await this.syncGoogleAvatarToStorage({
      userId: user.id,
      picture: profile.picture,
      previousAvatarUrl: user.avatarUrl,
    });

    await this.userRepository.update(user.id, {
      firstName: profile.firstName || user.firstName || null,
      lastName: profile.lastName || user.lastName || null,
      // Never downgrade verification performed through the application's email link.
      isEmailVerified: profile.isEmailVerified === true || user.isEmailVerified,
      lastLoginAt: new Date(),
      ...(syncedAvatarUrl ? { avatarUrl: syncedAvatarUrl } : {}),
    });
    await this.invalidateUserCache(user.id);

    const fresh = await this.findOne(user.id);
    if (!fresh) {
      throw new Error('User not found after Google sync');
    }
    return { user: fresh, created: false };
  }

  /** Hapus cache JWT user (panggil juga dari modul lain setelah mengubah role/scope). */
  async invalidateUserCache(userId: string): Promise<void> {
    if (this.redisService.isAvailable()) {
      await this.redisService.delByPrefix(`user:${userId}`);
    }
  }

  /**
   * Hapus cache Redis untuk semua user yang punya roleId (mis. setelah assignPermissions ke role).
   */
  async invalidateUserCacheForUsersHavingRole(roleId: number): Promise<void> {
    if (!this.redisService.isAvailable()) {
      return;
    }
    const rows = await this.userRepository.manager
      .createQueryBuilder()
      .select('ur.userId', 'userId')
      .from('user_roles', 'ur')
      .where('ur.roleId = :roleId', { roleId })
      .getRawMany<{ userId: string }>();
    const uniqueUserIds = [...new Set(rows.map((r) => r.userId))];
    for (const userId of uniqueUserIds) {
      await this.invalidateUserCache(userId);
    }
  }

  // Helper method to get status by code
  async findAllStatuses(): Promise<UserStatus[]> {
    return this.userStatusRepository.find({
      where: { isActive: true },
      order: {
        id: 'ASC',
      },
    }).then((rows) => rows.filter((row) => row.code !== 'inactive'));
  }

  // Helper method to get status by code
  async getStatusByCode(code: string): Promise<UserStatus | null> {
    return this.userStatusRepository.findOne({
      where: { code },
    });
  }

  /**
   * User management: akun superadmin tidak ditampilkan ke user lain (bukan untuk JWT/findOne internal).
   */
  shouldHideUserFromViewer(target: User | null, viewerUserId: string): boolean {
    if (!target) {
      return false;
    }
    return (
      this.hasRole(target, SUPERADMIN_ROLE_CODE) && target.id !== viewerUserId
    );
  }

  private applyExcludeSuperadminUsers(qb: SelectQueryBuilder<User>): void {
    qb.andWhere(
      `user.id NOT IN (
        SELECT ur."userId" FROM "user_roles" ur
        INNER JOIN "roles" r ON r."id" = ur."roleId"
        WHERE r."code" = :_excludeSuperadminCode
      )`,
      { _excludeSuperadminCode: SUPERADMIN_ROLE_CODE },
    );
  }

  // Helper methods for role/permission checks
  hasRole(user: User, roleCode: string): boolean {
    if (!user.roles) {
      return false;
    }
    return user.roles.some((role) => role.code === roleCode);
  }

  /**
   * Kekuatan pemanggil mengikuti role sesi.
   * Tanpa activeRoleCode, jatuh ke keanggotaan role mana pun pada tenant aktif.
   */
  private actingAs(user: User | null | undefined, roleCode: string): boolean {
    if (!user) return false;
    const active = user.activeRoleCode?.trim();
    if (active) return active === roleCode;
    return this.hasRole(user, roleCode);
  }

  hasPermission(user: User, permissionCode: string): boolean {
    if (isActiveSuperadmin(user)) return true;
    return activeRolePermissionCodes(user).has(permissionCode);
  }

  hasAnyPermission(user: User, permissionCodes: string[]): boolean {
    return permissionCodes.some((code) => this.hasPermission(user, code));
  }

  async findRoleByCode(code: string): Promise<Role | null> {
    return this.roleRepository.findOne({ where: { code } });
  }

  private assertNotOwnUserRecord(
    currentUser: User | undefined,
    targetId: string,
    message: string,
  ): void {
    if (
      currentUser &&
      String(currentUser.id) === String(targetId)
    ) {
      throw new ForbiddenException(message);
    }
  }

  /**
   * Role admin hanya boleh ditambahkan oleh superadmin.
   * Pemanggil lain yang mengirim id role admin pada user yang sudah memilikinya tidak ditolak;
   * baris role itu tetap dipertahankan dan tidak dihapus.
   */
  private async assertCallerMayGrantAdminRole(
    currentUser: User | undefined,
    roleIds: number[] | undefined,
    targetAlreadyHasAdmin: boolean,
  ): Promise<void> {
    if (this.actingAs(currentUser, SUPERADMIN_ROLE_CODE)) {
      return;
    }
    if (!roleIds?.length || targetAlreadyHasAdmin) {
      return;
    }
    const adminRole = await this.roleRepository.findOne({
      where: { code: ADMIN_ROLE_CODE },
    });
    if (adminRole && roleIds.includes(adminRole.id)) {
      throw new ForbiddenException(
        'Only a superadmin can assign the admin role.',
      );
    }
  }

  /**
   * Superadmin hanya untuk akun sistem; tidak boleh ditambahkan lewat assignRoles.
   * User yang sudah punya superadmin boleh mengirim kembali id role tersebut (mis. edit profil).
   */
  private async assertSuperadminNotNewlyAssigned(
    roleIds: number[],
    targetUser: User | null,
  ): Promise<void> {
    const superadminRole = await this.roleRepository.findOne({
      where: { code: SUPERADMIN_ROLE_CODE },
    });
    if (!superadminRole || !roleIds.includes(superadminRole.id)) {
      return;
    }
    const alreadyHadSuperadmin =
      targetUser?.roles?.some((r) => r.code === SUPERADMIN_ROLE_CODE) ?? false;
    if (!alreadyHadSuperadmin) {
      throw new BadRequestException(
        'Role superadmin tidak dapat ditetapkan lewat penugasan role.',
      );
    }
  }

  // Methods for role assignment are now centralized via assignRoles (using array roleIds)
}
