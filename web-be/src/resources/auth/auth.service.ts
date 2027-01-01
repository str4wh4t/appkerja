import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, MoreThan, Repository } from 'typeorm';
import { createHash, randomUUID } from 'crypto';
import { UsersService } from '../users/users.service.js';
import { User } from '../users/entities/user.entity.js';
import { SUPERADMIN_ROLE_CODE } from '../roles/entities/role.entity.js';
import * as bcrypt from 'bcrypt';
import { GoogleOauthService } from './services/index.js';
import type { GoogleUserInfo } from './services/google-oauth.service.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { UserTenant } from '../tenants/entities/user-tenant.entity.js';
import { UserRole } from '../user-roles/entities/user-role.entity.js';
import { RedisService } from '../../redis/redis.service.js';
import { AuthSession } from './entities/index.js';
import { AuthSessionType } from './dto/auth-session.type.js';
import { EmailService } from '../email/email.service.js';
import {
  resolveSessionSelection,
  type SessionSelection,
} from './session-access.js';

type GoogleOauthStatePayload = {
  type: 'google_oauth_state';
  tenantId: string;
  nonce: string;
};

type GoogleCallbackResult = {
  user: User;
  /** Tenant pada state OAuth. Dipakai di URL redirect, bukan untuk sesi user yang sudah terdaftar. */
  tenantId: string;
  /**
   * Tenant sesi. Null bila user sudah terdaftar: login memakai keanggotaan yang sudah ada.
   * Terisi hanya untuk akun yang baru dibuat pada callback ini.
   */
  sessionTenantId: string | null;
};

type LoginExchangePayload = {
  userId: string;
  tenantId: string | null;
};

type AuthClientMeta = {
  userAgent?: string | null;
  ipAddress?: string | null;
  deviceName?: string | null;
  deviceType?: string | null;
};

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private googleOauthService: GoogleOauthService,
    private readonly redisService: RedisService,
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
    @InjectRepository(UserTenant)
    private readonly userTenantRepository: Repository<UserTenant>,
    @InjectRepository(UserRole)
    private readonly userRoleRepository: Repository<UserRole>,
    @InjectRepository(AuthSession)
    private readonly authSessionRepository: Repository<AuthSession>,
    private readonly emailService: EmailService,
  ) {}

  private readonly logger = new Logger(AuthService.name);

  private logAuthFailure(action: string, error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack : undefined;
    this.logger.error(`${action}: ${message}`, stack);
  }

  private readonly loginCodeMemoryStore = new Map<
    string,
    { expiresAt: number; payload: LoginExchangePayload }
  >();

  private sessionCacheKey(sessionId: string): string {
    return `auth:session:${sessionId}`;
  }

  private normalizeClientMeta(meta?: AuthClientMeta | null): Required<AuthClientMeta> {
    const ua = String(meta?.userAgent ?? '').trim();
    const normalizedUserAgent = ua.length > 0 ? ua.slice(0, 1024) : 'Unknown Device';
    const normalizedIp = String(meta?.ipAddress ?? '').trim().slice(0, 64);
    const rawType = String(meta?.deviceType ?? '').trim().toLowerCase();
    const explicitType =
      rawType === 'mobile' || rawType === 'desktop' || rawType === 'tablet'
        ? rawType
        : '';

    const inferredType =
      explicitType ||
      (/mobile|android|iphone|ipad/i.test(normalizedUserAgent)
        ? 'mobile'
        : 'desktop');
    const normalizedName = String(meta?.deviceName ?? '').trim();
    const inferredName =
      normalizedName.length > 0
        ? normalizedName.slice(0, 255)
        : inferredType === 'mobile'
          ? 'Mobile Device'
          : 'Desktop Device';

    return {
      userAgent: normalizedUserAgent,
      ipAddress: normalizedIp || null,
      deviceName: inferredName,
      deviceType: inferredType,
    };
  }

  private hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private resolveSessionExpiryFromRefreshToken(refreshToken: string): Date {
    const decoded = this.jwtService.decode(refreshToken) as
      | { exp?: number }
      | null;
    if (decoded?.exp && Number.isFinite(decoded.exp)) {
      return new Date(decoded.exp * 1000);
    }
    const fallback = Date.now() + 30 * 24 * 60 * 60 * 1000;
    return new Date(fallback);
  }

  private async markSessionActiveInRedis(
    sessionId: string,
    userId: string,
    expiresAt: Date,
  ): Promise<void> {
    if (!this.redisService.isAvailable()) return;
    const ttlMs = Math.max(1000, expiresAt.getTime() - Date.now());
    await this.redisService.set(
      this.sessionCacheKey(sessionId),
      { userId, revoked: false },
      ttlMs,
    );
  }

  private async clearSessionInRedis(sessionId: string): Promise<void> {
    if (!this.redisService.isAvailable()) return;
    await this.redisService.del(this.sessionCacheKey(sessionId));
  }

  private async createOrRotateSession(params: {
    sessionId?: string | null;
    user: User;
    refreshToken: string;
    clientMeta?: AuthClientMeta | null;
  }): Promise<string> {
    const now = new Date();
    const sessionId = String(params.sessionId || '').trim() || randomUUID();
    const expiresAt = this.resolveSessionExpiryFromRefreshToken(
      params.refreshToken,
    );
    const refreshTokenHash = this.hashRefreshToken(params.refreshToken);
    const meta = this.normalizeClientMeta(params.clientMeta);

    const existing = await this.authSessionRepository.findOne({
      where: { id: sessionId, userId: params.user.id },
    });

    if (!existing) {
      const created = this.authSessionRepository.create({
        id: sessionId,
        userId: params.user.id,
        deviceName: meta.deviceName || 'Unknown Device',
        deviceType: meta.deviceType || 'desktop',
        userAgent: meta.userAgent || null,
        ipAddress: meta.ipAddress || null,
        refreshTokenHash,
        expiresAt,
        lastSeenAt: now,
        revokedAt: null,
      });
      await this.authSessionRepository.save(created);
    } else {
      existing.deviceName = meta.deviceName || existing.deviceName;
      existing.deviceType = meta.deviceType || existing.deviceType;
      existing.userAgent = meta.userAgent || existing.userAgent;
      existing.ipAddress = meta.ipAddress || existing.ipAddress;
      existing.refreshTokenHash = refreshTokenHash;
      existing.expiresAt = expiresAt;
      existing.lastSeenAt = now;
      existing.revokedAt = null;
      await this.authSessionRepository.save(existing);
    }

    await this.markSessionActiveInRedis(sessionId, params.user.id, expiresAt);
    return sessionId;
  }

  private async getActiveSessionById(
    userId: string,
    sessionId: string,
  ): Promise<AuthSession | null> {
    const normalized = String(sessionId || '').trim();
    if (!normalized) return null;

    const now = new Date();
    if (this.redisService.isAvailable()) {
      const cached = await this.redisService.get<{ userId?: string; revoked?: boolean }>(
        this.sessionCacheKey(normalized),
      );
      if (cached && cached.userId === userId && cached.revoked !== true) {
        const dbRow = await this.authSessionRepository.findOne({
          where: {
            id: normalized,
            userId,
            revokedAt: IsNull(),
            expiresAt: MoreThan(now),
          },
        });
        return dbRow ?? null;
      }
    }

    const session = await this.authSessionRepository.findOne({
      where: {
        id: normalized,
        userId,
        revokedAt: IsNull(),
        expiresAt: MoreThan(now),
      },
    });
    if (!session) return null;
    await this.markSessionActiveInRedis(session.id, userId, session.expiresAt);
    return session;
  }

  private async revokeSessionRow(session: AuthSession): Promise<void> {
    const now = new Date();
    await this.authSessionRepository.update(session.id, {
      revokedAt: now,
      lastSeenAt: now,
    });
    await this.clearSessionInRedis(session.id);
  }

  private mapSessionToGraphql(
    row: AuthSession,
    currentSessionId?: string | null,
  ): AuthSessionType {
    return {
      id: row.id,
      deviceName: row.deviceName,
      deviceType: row.deviceType,
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      lastSeenAt: row.lastSeenAt,
      expiresAt: row.expiresAt,
      isCurrent: Boolean(
        currentSessionId && row.id === String(currentSessionId).trim(),
      ),
    };
  }

  private canContinueGoogleOnboarding(user: User): boolean {
    return Boolean(user.googleId?.trim()) && user.completedAt == null;
  }

  /** Normalisasi input role aktif (UI); null = tidak disematkan di JWT. */
  private normalizeActiveRoleCodeInput(raw?: string | null): string | null {
    if (raw == null) {
      return null;
    }
    const t = String(raw).trim();
    return t.length > 0 ? t : null;
  }

  private normalizeActiveTenantIdInput(raw?: string | null): string | null {
    if (raw == null) {
      return null;
    }
    const t = String(raw).trim();
    return t.length > 0 ? t : null;
  }

  private getDefaultTenantCode(): string {
    return (
      this.configService.get<string>('app.defaultTenantCode') ||
      process.env.DEFAULT_TENANT_CODE ||
      'default'
    );
  }

  private getGoogleStateSecret(): string {
    return (
      this.configService.get<string>('app.google.stateSecret') ||
      this.configService.get<string>('app.jwt.secret') ||
      'google-state-secret'
    );
  }

  private getGoogleLoginCodeExpiresInMs(): number {
    const value = this.configService.get<number>(
      'app.google.loginCodeExpiresInMs',
    );
    return Number.isFinite(value) && value! > 0 ? Number(value) : 60_000;
  }

  private async resolveTenantForGoogleFlow(
    tenantCodeRaw?: string,
  ): Promise<Tenant> {
    const requested = String(tenantCodeRaw || '').trim();
    const defaultCode = this.getDefaultTenantCode();
    const requestedCode = requested.length > 0 ? requested : defaultCode;

    const requestedTenant = await this.tenantRepository.findOne({
      where: { code: requestedCode, deletedAt: IsNull() },
    });
    if (requestedTenant) {
      return requestedTenant;
    }

    const fallbackTenant = await this.tenantRepository.findOne({
      where: { code: defaultCode, deletedAt: IsNull() },
    });
    if (fallbackTenant) {
      return fallbackTenant;
    }

    throw new BadRequestException(
      `Tenant "${defaultCode}" tidak ditemukan. Jalankan seeder tenant terlebih dahulu.`,
    );
  }

  buildGoogleAuthState(tenantId: string): string {
    const stateExpiresIn =
      this.configService.get<string>('app.google.stateExpiresIn') || '10m';
    return this.jwtService.sign(
      {
        type: 'google_oauth_state',
        tenantId,
        nonce: randomUUID(),
      } satisfies GoogleOauthStatePayload,
      {
        secret: this.getGoogleStateSecret(),
        expiresIn: stateExpiresIn as any,
      },
    );
  }

  private verifyGoogleAuthState(state: string): GoogleOauthStatePayload {
    try {
      const payload = this.jwtService.verify(state, {
        secret: this.getGoogleStateSecret(),
      });
      if (payload.type !== 'google_oauth_state' || !payload.tenantId) {
        throw new BadRequestException('State OAuth tidak valid.');
      }
      return payload;
    } catch {
      throw new BadRequestException(
        'State OAuth tidak valid atau kedaluwarsa.',
      );
    }
  }

  private async ensureUserTenantMembership(
    userId: string,
    tenantId: string,
  ): Promise<void> {
    const membership = await this.userTenantRepository.findOne({
      where: { userId, tenantId },
    });
    if (membership) {
      return;
    }
    await this.userTenantRepository.save(
      this.userTenantRepository.create({ userId, tenantId }),
    );
  }

  private async ensureGuestRoleAssignment(
    userId: string,
    tenantId: string,
  ): Promise<void> {
    await this.usersService.ensureRoleAssignment(userId, 'guest', tenantId);
  }

  private async storeOneTimeLoginCode(
    payload: LoginExchangePayload,
  ): Promise<string> {
    const code = randomUUID();
    const ttlMs = this.getGoogleLoginCodeExpiresInMs();
    const key = `auth:google:code:${code}`;
    if (this.redisService.isAvailable()) {
      await this.redisService.set(key, payload, ttlMs);
      return code;
    }

    this.loginCodeMemoryStore.set(code, {
      payload,
      expiresAt: Date.now() + ttlMs,
    });
    return code;
  }

  private async consumeOneTimeLoginCode(
    code: string,
  ): Promise<LoginExchangePayload> {
    const normalized = String(code || '').trim();
    if (!normalized) {
      throw new BadRequestException('Code wajib diisi.');
    }

    const key = `auth:google:code:${normalized}`;
    if (this.redisService.isAvailable()) {
      const payload = await this.redisService.getDel<LoginExchangePayload>(key);
      if (!payload) {
        throw new BadRequestException(
          'Code tidak valid atau sudah kedaluwarsa.',
        );
      }
      return payload;
    }

    const found = this.loginCodeMemoryStore.get(normalized);
    this.loginCodeMemoryStore.delete(normalized);
    if (!found || found.expiresAt <= Date.now()) {
      throw new BadRequestException('Code tidak valid atau sudah kedaluwarsa.');
    }
    return found.payload;
  }

  private async tenantHasAssignedRole(
    userId: string,
    tenantId: string,
  ): Promise<boolean> {
    const count = await this.userRoleRepository.count({
      where: { userId, tenantId },
    });
    return count > 0;
  }

  private async listValidMembershipTenantIds(userId: string): Promise<string[]> {
    const memberships = await this.userTenantRepository.find({
      where: { userId },
      order: { createdAt: 'ASC' },
    });
    const tenantIds: string[] = [];
    for (const membership of memberships) {
      const tenant = await this.tenantRepository.findOne({
        where: { id: membership.tenantId, deletedAt: IsNull() },
      });
      if (tenant) {
        tenantIds.push(membership.tenantId);
      }
    }
    return tenantIds;
  }

  private async resolveDefaultActiveTenantId(
    user: User,
  ): Promise<string | null> {
    if (await this.usersService.isSuperadmin(user.id)) {
      const firstTenant = await this.tenantRepository.findOne({
        where: { deletedAt: IsNull() },
        order: { createdAt: 'ASC' },
      });
      return firstTenant?.id ?? null;
    }

    const tenantIds = await this.listValidMembershipTenantIds(user.id);
    for (const tenantId of tenantIds) {
      if (await this.tenantHasAssignedRole(user.id, tenantId)) {
        return tenantId;
      }
    }
    return tenantIds[0] ?? null;
  }

  private async assertActiveTenantBelongsToUser(
    user: User,
    activeTenantIdRaw?: string | null,
  ): Promise<string> {
    const normalized = this.normalizeActiveTenantIdInput(activeTenantIdRaw);
    const targetTenantId =
      normalized ?? (await this.resolveDefaultActiveTenantId(user));
    if (!targetTenantId) {
      throw new BadRequestException("We can't sign in to your account");
    }

    if (await this.usersService.isSuperadmin(user.id)) {
      const tenant = await this.tenantRepository.findOne({
        where: { id: targetTenantId, deletedAt: IsNull() },
      });
      if (!tenant) {
        throw new BadRequestException("We can't sign in to your account");
      }
      return targetTenantId;
    }

    const tenant = await this.tenantRepository.findOne({
      where: { id: targetTenantId, deletedAt: IsNull() },
    });
    if (!tenant) {
      throw new BadRequestException("We can't sign in to your account");
    }

    const membership = await this.userTenantRepository.findOne({
      where: { userId: user.id, tenantId: targetTenantId },
    });
    if (!membership) {
      throw new BadRequestException("We can't sign in to your account");
    }
    return targetTenantId;
  }

  async findAccessibleTenants(user: User): Promise<Tenant[]> {
    if (await this.usersService.isSuperadmin(user.id)) {
      return this.tenantRepository.find({
        where: { deletedAt: IsNull() },
        order: { name: 'ASC' },
      });
    }
    const tenantIds = await this.listValidMembershipTenantIds(user.id);
    const tenantIdsWithRole: string[] = [];
    for (const tenantId of tenantIds) {
      if (await this.tenantHasAssignedRole(user.id, tenantId)) {
        tenantIdsWithRole.push(tenantId);
      }
    }
    if (tenantIdsWithRole.length === 0) {
      return [];
    }
    return this.tenantRepository.find({
      where: { id: In(tenantIdsWithRole), deletedAt: IsNull() },
      order: { name: 'ASC' },
    });
  }

  async findActiveTenant(user: User): Promise<Tenant | null> {
    const activeTenantId = this.normalizeActiveTenantIdInput(
      user.activeTenantId,
    );
    if (!activeTenantId) {
      return null;
    }
    return this.tenantRepository.findOne({
      where: { id: activeTenantId, deletedAt: IsNull() },
    });
  }

  /**
   * Role dan unit sesi. Role kosong memakai penugasan pertama.
   * Unit kosong memakai scope unit pertama, atau null bila role tidak berscope.
   */
  private selectSession(
    user: User,
    requestedRole: string | null,
    requestedUnit: string | null,
  ) {
    return resolveSessionSelection(
      user.userRoles ?? [],
      requestedRole,
      requestedUnit,
    );
  }

  /**
   * Scope unit yang sudah dihapus tidak boleh menggagalkan refresh.
   * Role yang sudah tidak dimiliki tetap ditolak.
   */
  private isStaleUnitSelection(error: unknown): boolean {
    if (!(error instanceof BadRequestException)) {
      return false;
    }
    const response = error.getResponse();
    const message =
      typeof response === 'string'
        ? response
        : String((response as { message?: unknown }).message ?? '');
    return (
      message.includes('tidak memiliki unit scope') ||
      message.includes('bukan scope dari role')
    );
  }

  private selectPreservedSession(
    user: User,
    requestedRole: string | null,
    requestedUnit: string | null,
  ): SessionSelection {
    try {
      return this.selectSession(user, requestedRole, requestedUnit);
    } catch (error) {
      if (requestedUnit && this.isStaleUnitSelection(error)) {
        return this.selectSession(user, requestedRole, null);
      }
      throw error;
    }
  }

  async generateAccessToken(
    user: User,
    options?: {
      impersonatedByUserId?: string | null;
      activeRoleCode?: string | null;
      activeTenantId?: string | null;
      activeUnitId?: string | null;
      /** Token terbatas: hanya endpoint onboarding Google. */
      purpose?: string | null;
      sessionId?: string | null;
    },
  ): Promise<string> {
    const jwtConfig = this.configService.get<any>('app.jwt');

    const payload: Record<string, unknown> = {
      sub: user.id,
      email: user.email,
      googleId: user.googleId,
      type: 'access',
    };
    if (options?.impersonatedByUserId) {
      payload.impersonatedByUserId = options.impersonatedByUserId;
    }
    if (options?.activeRoleCode != null && options.activeRoleCode.length > 0) {
      payload.activeRoleCode = options.activeRoleCode;
    }
    if (options?.activeTenantId != null && options.activeTenantId.length > 0) {
      payload.activeTenantId = options.activeTenantId;
    }
    if (options?.activeUnitId != null && options.activeUnitId.length > 0) {
      payload.activeUnitId = options.activeUnitId;
    }
    if (options?.purpose != null && String(options.purpose).length > 0) {
      payload.purpose = String(options.purpose);
    }
    if (options?.sessionId != null && String(options.sessionId).trim().length > 0) {
      payload.sid = String(options.sessionId).trim();
    }

    return this.jwtService.sign(payload, {
      secret: jwtConfig.secret,
      expiresIn: jwtConfig.expiresIn,
    });
  }

  async generateRefreshToken(
    user: User,
    options?: {
      impersonatedByUserId?: string | null;
      activeRoleCode?: string | null;
      activeTenantId?: string | null;
      activeUnitId?: string | null;
      purpose?: string | null;
      sessionId?: string | null;
    },
  ): Promise<string> {
    const jwtConfig = this.configService.get<any>('app.jwt');

    const payload: Record<string, unknown> = {
      sub: user.id,
      type: 'refresh',
    };
    if (options?.impersonatedByUserId) {
      payload.impersonatedByUserId = options.impersonatedByUserId;
    }
    if (options?.activeRoleCode != null && options.activeRoleCode.length > 0) {
      payload.activeRoleCode = options.activeRoleCode;
    }
    if (options?.activeTenantId != null && options.activeTenantId.length > 0) {
      payload.activeTenantId = options.activeTenantId;
    }
    if (options?.activeUnitId != null && options.activeUnitId.length > 0) {
      payload.activeUnitId = options.activeUnitId;
    }
    if (options?.purpose != null && String(options.purpose).length > 0) {
      payload.purpose = String(options.purpose);
    }
    if (options?.sessionId != null && String(options.sessionId).trim().length > 0) {
      payload.sid = String(options.sessionId).trim();
    }

    return this.jwtService.sign(payload, {
      secret: jwtConfig.refreshSecret,
      expiresIn: jwtConfig.refreshExpiresIn,
    });
  }

  // Backward compatibility
  async generateJwtToken(user: User): Promise<string> {
    return this.generateAccessToken(user);
  }

  async login(
    user: User,
    options?: {
      impersonatedByUserId?: string | null;
      activeRoleCode?: string | null;
      activeTenantId?: string | null;
      activeUnitId?: string | null;
      purpose?: string | null;
      sessionId?: string | null;
      clientMeta?: AuthClientMeta | null;
    },
  ) {
    const activeTenantId = await this.assertActiveTenantBelongsToUser(
      user,
      options?.activeTenantId,
    );
    const scoped = await this.usersService.findOne(
      user.id,
      activeTenantId,
      false,
      { enforceMembership: false },
    );
    if (!scoped) {
      throw new UnauthorizedException('User not found');
    }
    const selection = this.selectSession(
      scoped,
      this.normalizeActiveRoleCodeInput(options?.activeRoleCode),
      this.normalizeActiveTenantIdInput(options?.activeUnitId),
    );
    const activeRoleCode = selection.activeRoleCode;
    const activeUnitId = selection.activeUnitId;

    const purpose =
      options?.purpose != null && String(options.purpose).trim().length > 0
        ? String(options.purpose).trim()
        : null;

    const sessionId = String(options?.sessionId || '').trim() || randomUUID();

    const accessToken = await this.generateAccessToken(scoped, {
      impersonatedByUserId: options?.impersonatedByUserId,
      activeRoleCode,
      activeTenantId,
      activeUnitId,
      purpose,
      sessionId,
    });
    const refreshToken = await this.generateRefreshToken(scoped, {
      impersonatedByUserId: options?.impersonatedByUserId,
      activeRoleCode,
      activeTenantId,
      activeUnitId,
      purpose,
      sessionId,
    });
    await this.createOrRotateSession({
      sessionId,
      user: scoped,
      refreshToken,
      clientMeta: options?.clientMeta,
    });
    const jwtConfig = this.configService.get<any>('app.jwt');

    const fullUser = scoped;

    Object.assign(fullUser, { activeRoleCode, activeTenantId, activeUnitId });

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: 'Bearer',
      expires_in: jwtConfig.expiresIn,
      user: fullUser,
      activeRoleCode,
      activeTenantId,
      activeUnitId,
      sessionId,
    };
  }

  async getGoogleAuthorizationUrl(tenantCodeRaw?: string): Promise<string> {
    try {
      const tenant = await this.resolveTenantForGoogleFlow(tenantCodeRaw);
      const state = this.buildGoogleAuthState(tenant.id);
      return this.googleOauthService.getAuthUrl(state);
    } catch (error) {
      this.logAuthFailure('Google login start failed', error);
      throw error;
    }
  }

  /**
   * Handle Google callback dengan authorization code + state tenant context.
   */
  async handleGoogleCallback(
    code: string,
    state?: string,
  ): Promise<GoogleCallbackResult> {
    if (!state) {
      throw new BadRequestException('State OAuth wajib diisi.');
    }
    const statePayload = this.verifyGoogleAuthState(state);

    const tenant = await this.tenantRepository.findOne({
      where: { id: statePayload.tenantId, deletedAt: IsNull() },
    });
    if (!tenant) {
      throw new BadRequestException('Tenant pada state OAuth tidak valid.');
    }

    const token = await this.googleOauthService.exchangeCodeForToken(code);
    const userInfo = await this.googleOauthService.getUserInfo(
      token.access_token,
    );
    return this.syncGoogleLogin(userInfo, tenant);
  }

  async loginWithNativeGoogle(idToken: string, clientMeta?: AuthClientMeta) {
    const userInfo = await this.googleOauthService.verifyNativeIdToken(idToken);
    const tenant = await this.resolveTenantForGoogleFlow();
    const { user, sessionTenantId } = await this.syncGoogleLogin(
      userInfo,
      tenant,
    );
    return this.issueGoogleSession(user, sessionTenantId, clientMeta);
  }

  private assertGoogleLoginStatus(
    user: User,
    needsGoogleOnboarding: boolean,
  ): void {
    if (
      user.status?.code !== 'active' &&
      !(user.status?.code === 'inactive' && needsGoogleOnboarding)
    ) {
      throw new UnauthorizedException('User account is not active');
    }
  }

  private async syncGoogleLogin(
    userInfo: GoogleUserInfo,
    tenant: Tenant,
  ): Promise<GoogleCallbackResult> {
    const emailDomain = userInfo.email.toLowerCase().split('@')[1] || '';
    const trustedGoogleEmail =
      userInfo.email_verified === true &&
      (emailDomain === 'gmail.com' ||
        (Boolean(userInfo.hd) && userInfo.hd?.toLowerCase() === emailDomain));

    const synced = await this.usersService.syncFromGoogle({
      googleId: userInfo.sub,
      email: userInfo.email.toLowerCase(),
      firstName: userInfo.given_name,
      lastName: userInfo.family_name,
      isEmailVerified: trustedGoogleEmail,
      hostedDomain: userInfo.hd,
      picture: userInfo.picture,
    });
    const user = synced.user;

    this.assertGoogleLoginStatus(user, this.canContinueGoogleOnboarding(user));

    if (synced.created) {
      // Provision on creation even if the user still needs to verify email.
      // A later sign-in is an existing account and cannot add a guest role.
      await this.ensureUserTenantMembership(user.id, tenant.id);
      await this.ensureGuestRoleAssignment(user.id, tenant.id);
    }

    if (!trustedGoogleEmail && !user.isEmailVerified) {
      await this.emailService.requestVerification(user.id);
      throw new UnauthorizedException(
        'Verify your email using the link sent to your address before signing in.',
      );
    }

    return {
      user,
      tenantId: tenant.id,
      sessionTenantId: synced.created ? tenant.id : null,
    };
  }

  async createGoogleLoginExchangeCode(
    user: User,
    tenantId: string | null,
  ): Promise<string> {
    return this.storeOneTimeLoginCode({
      userId: user.id,
      tenantId,
    });
  }

  async exchangeGoogleLoginCode(code: string) {
    try {
      const payload = await this.consumeOneTimeLoginCode(code);
      const user = await this.usersService.findOne(payload.userId);
      if (!user) {
        throw new UnauthorizedException('User tidak ditemukan.');
      }
      return await this.issueGoogleSession(user, payload.tenantId);
    } catch (error) {
      this.logAuthFailure('Google login exchange failed', error);
      throw error;
    }
  }

  private async issueGoogleSession(
    user: User,
    tenantId: string | null,
    clientMeta?: AuthClientMeta,
  ) {
    const needsGoogleOnboarding = this.canContinueGoogleOnboarding(user);
    this.assertGoogleLoginStatus(user, needsGoogleOnboarding);
    const sessionTenantId = tenantId?.trim();
    const purpose = needsGoogleOnboarding ? ('google_onboarding' as const) : null;
    return {
      ...(await this.login(user, {
        ...(sessionTenantId ? { activeTenantId: sessionTenantId } : {}),
        ...(purpose ? { purpose } : {}),
        ...(clientMeta ? { clientMeta } : {}),
      })),
      token_purpose: purpose,
    };
  }

  /**
   * Selesaikan onboarding SSO (nama, phone, username), lalu terbitkan JWT penuh.
   */
  async completeSsoOnboarding(
    currentUser: User & { jwtPurpose?: string | null; jwtSessionId?: string | null },
    input: {
      firstName: string;
      lastName?: string | null;
      username: string;
      phone: string;
    },
  ) {
    if (currentUser.jwtPurpose !== 'google_onboarding') {
      throw new ForbiddenException(
        'Token tidak valid untuk menyelesaikan onboarding SSO.',
      );
    }
    await this.usersService.completeSsoOnboarding(currentUser.id, input);
    const user = await this.usersService.findOne(currentUser.id);
    if (!user) {
      throw new UnauthorizedException('User tidak ditemukan.');
    }
    return this.login(user, {
      activeTenantId: currentUser.activeTenantId ?? undefined,
      sessionId: currentUser.jwtSessionId ?? null,
    });
  }

  /**
   * Validate user dengan username/email dan password
   */
  async validateUser(usernameOrEmail: string, password: string): Promise<User> {
    // Find user by username or email
    const user = await this.usersService.findByUsernameOrEmail(usernameOrEmail);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isEmailVerified) {
      throw new UnauthorizedException('Verify your email address before signing in.');
    }

    // Check if user is active
    if (user.status?.code !== 'active') {
      throw new UnauthorizedException('User account is not active');
    }

    // Update last login time
    await this.usersService.update(user.id, {
      lastLoginAt: new Date(),
    });

    const updatedUser = await this.usersService.findOne(user.id);
    if (!updatedUser) {
      throw new Error('User not found after update');
    }

    return updatedUser;
  }

  /**
   * Login dengan username/email dan password
   */
  async loginWithCredentials(
    usernameOrEmail: string,
    password: string,
    clientMeta?: AuthClientMeta | null,
  ) {
    try {
      const user = await this.validateUser(usernameOrEmail, password);
      return await this.login(user, { clientMeta });
    } catch (error) {
      this.logAuthFailure('Password login failed', error);
      throw error;
    }
  }

  /**
   * Ganti password untuk user yang sedang login (verifikasi password lama).
   */
  async changePassword(
    currentUser: User,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    await this.usersService.changeOwnPassword(
      currentUser.id,
      currentPassword,
      newPassword,
    );
  }

  /**
   * Ganti role dan unit sesi. Token baru membawa kombinasi itu.
   * Izin mengikuti role yang dipilih pada tenant aktif.
   */
  async setActiveRole(
    currentUser: User & {
      impersonatedByUserId?: string;
      jwtSessionId?: string | null;
    },
    activeRoleCodeRaw: string,
    activeUnitIdRaw?: string | null,
  ) {
    const fullUser = await this.usersService.findOne(
      currentUser.id,
      currentUser.activeTenantId,
      false,
      { enforceMembership: false },
    );
    if (!fullUser) {
      throw new UnauthorizedException('User not found');
    }
    const normalized = this.normalizeActiveRoleCodeInput(activeRoleCodeRaw);
    if (normalized === null) {
      throw new BadRequestException('activeRoleCode wajib diisi');
    }
    return this.login(fullUser, {
      impersonatedByUserId: currentUser.impersonatedByUserId ?? null,
      activeRoleCode: normalized,
      activeUnitId: activeUnitIdRaw ?? null,
      activeTenantId: currentUser.activeTenantId ?? null,
      sessionId: currentUser.jwtSessionId ?? null,
    });
  }

  async setActiveTenant(
    currentUser: User & {
      impersonatedByUserId?: string;
      jwtSessionId?: string | null;
    },
    activeTenantIdRaw: string,
  ) {
    const fullUser = await this.usersService.findOne(currentUser.id);
    if (!fullUser) {
      throw new UnauthorizedException('User not found');
    }
    const activeTenantId = await this.assertActiveTenantBelongsToUser(
      fullUser,
      activeTenantIdRaw,
    );
    if (
      !(await this.usersService.isSuperadmin(fullUser.id)) &&
      !(await this.tenantHasAssignedRole(fullUser.id, activeTenantId))
    ) {
      throw new BadRequestException(
        'This tenant has no role for your account.',
      );
    }
    return this.login(fullUser, {
      impersonatedByUserId: currentUser.impersonatedByUserId ?? null,
      activeTenantId,
      sessionId: currentUser.jwtSessionId ?? null,
    });
  }

  /**
   * Refresh access token menggunakan refresh token
   */
  async refreshToken(refreshToken: string) {
    const jwtConfig = this.configService.get<any>('app.jwt');

    try {
      // Verify refresh token dengan refreshSecret
      const payload = this.jwtService.verify(refreshToken, {
        secret: jwtConfig.refreshSecret,
      });

      // Validate token type
      if (payload.type !== 'refresh') {
        throw new UnauthorizedException('Invalid token type');
      }

      const sid = String(payload.sid || '').trim() || randomUUID();

      const account = await this.usersService.findOne(payload.sub, null, false, {
        enforceMembership: false,
      });
      if (!account) {
        throw new UnauthorizedException('User not found');
      }

      const needsGoogleOnboarding = this.canContinueGoogleOnboarding(account);
      const isGoogleOnboardingToken = payload.purpose === 'google_onboarding';

      if (
        account.status?.code !== 'active' &&
        !(isGoogleOnboardingToken && account.status?.code === 'inactive' && needsGoogleOnboarding)
      ) {
        throw new UnauthorizedException('User account is not active');
      }

      const activeTenantId = await this.assertActiveTenantBelongsToUser(
        account,
        (payload.activeTenantId as string | undefined) ?? null,
      );
      const user = await this.usersService.findOne(
        payload.sub,
        activeTenantId,
        false,
        { enforceMembership: false },
      );
      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      const preservedRole = this.normalizeActiveRoleCodeInput(
        payload.activeRoleCode as string | undefined,
      );
      const preservedUnit = this.normalizeActiveTenantIdInput(
        payload.activeUnitId as string | undefined,
      );
      const selection = this.selectPreservedSession(
        user,
        preservedRole,
        preservedUnit,
      );
      const activeRoleCode = selection.activeRoleCode;
      const activeUnitId = selection.activeUnitId;

      const purposeRaw = payload.purpose;
      const purpose =
        typeof purposeRaw === 'string' && purposeRaw.trim().length > 0
          ? purposeRaw.trim()
          : null;

      if (payload.sid) {
        const session = await this.getActiveSessionById(user.id, sid);
        if (!session) {
          throw new UnauthorizedException('Session is no longer active');
        }
        const incomingRefreshHash = this.hashRefreshToken(refreshToken);
        if (
          session.refreshTokenHash &&
          session.refreshTokenHash !== incomingRefreshHash
        ) {
          throw new UnauthorizedException('Refresh token mismatch');
        }
      }

      // Generate new access token
      const newAccessToken = await this.generateAccessToken(user, {
        impersonatedByUserId: payload.impersonatedByUserId ?? null,
        activeRoleCode,
        activeTenantId,
        activeUnitId,
        purpose,
        sessionId: sid,
      });

      // Generate new refresh token (token rotation untuk security)
      const newRefreshToken = await this.generateRefreshToken(user, {
        impersonatedByUserId: payload.impersonatedByUserId ?? null,
        activeRoleCode,
        activeTenantId,
        activeUnitId,
        purpose,
        sessionId: sid,
      });
      await this.createOrRotateSession({
        sessionId: sid,
        user,
        refreshToken: newRefreshToken,
      });

      return {
        access_token: newAccessToken,
        refresh_token: newRefreshToken,
        token_type: 'Bearer',
        expires_in: jwtConfig.expiresIn,
        activeRoleCode,
        activeTenantId,
        activeUnitId,
        sessionId: sid,
      };
    } catch (error: any) {
      if (error.name === 'TokenExpiredError') {
        this.logAuthFailure('Refresh token failed', error);
        throw new UnauthorizedException('Refresh token has expired');
      }
      if (error.name === 'JsonWebTokenError') {
        this.logAuthFailure('Refresh token failed', error);
        throw new UnauthorizedException('Invalid refresh token');
      }
      this.logAuthFailure('Refresh token failed', error);
      throw error;
    }
  }

  async impersonate(
    currentUser: User & { impersonatedByUserId?: string | null },
    targetUserId: string,
  ) {
    if (currentUser.impersonatedByUserId) {
      throw new BadRequestException(
        'Tidak dapat melakukan impersonate saat sedang dalam mode impersonate',
      );
    }
    if (currentUser.id === targetUserId) {
      throw new BadRequestException(
        'Tidak dapat melakukan impersonate ke user sendiri',
      );
    }

    const targetUser = await this.usersService.findOne(
      targetUserId,
      currentUser.activeTenantId,
      false,
      { enforceMembership: true },
    );
    if (!targetUser) {
      throw new UnauthorizedException('Target user tidak ditemukan');
    }

    if (targetUser.status?.code !== 'active') {
      throw new UnauthorizedException('Target user tidak aktif');
    }

    if (this.usersService.hasRole(targetUser, SUPERADMIN_ROLE_CODE)) {
      throw new ForbiddenException(
        'Tidak dapat melakukan impersonate ke akun superadmin',
      );
    }

    return this.login(targetUser, {
      impersonatedByUserId: currentUser.id,
      activeTenantId: currentUser.activeTenantId ?? null,
    });
  }

  async exitImpersonation(
    currentUser: User & {
      impersonatedByUserId?: string;
      jwtSessionId?: string | null;
    },
  ) {
    const originalUserId = currentUser.impersonatedByUserId;
    if (!originalUserId) {
      throw new BadRequestException('Saat ini tidak dalam mode impersonate');
    }

    const originalUser = await this.usersService.findOne(
      originalUserId,
      currentUser.activeTenantId,
      false,
      { enforceMembership: false },
    );
    if (!originalUser) {
      throw new UnauthorizedException('User asli tidak ditemukan');
    }

    if (originalUser.status?.code !== 'active') {
      throw new UnauthorizedException('User asli tidak aktif');
    }

    // Pertahankan tenant konteks dari JWT impersonate (sama seperti saat impersonate dimulai).
    // Tanpa ini, login() memakai tenant default user asli sehingga operator kehilangan tenant B.
    return this.login(originalUser, {
      activeTenantId: currentUser.activeTenantId ?? null,
      sessionId: currentUser.jwtSessionId ?? null,
    });
  }

  async listMySessions(currentUser: User & { jwtSessionId?: string | null }) {
    const rows = await this.authSessionRepository.find({
      where: {
        userId: currentUser.id,
        revokedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
      order: { lastSeenAt: 'DESC', createdAt: 'DESC' },
    });
    return rows.map((row) =>
      this.mapSessionToGraphql(row, currentUser.jwtSessionId ?? null),
    );
  }

  async revokeSession(
    currentUser: User & { jwtSessionId?: string | null },
    sessionId: string,
  ): Promise<boolean> {
    const session = await this.authSessionRepository.findOne({
      where: {
        id: String(sessionId).trim(),
        userId: currentUser.id,
      },
    });
    if (!session) {
      return false;
    }
    await this.revokeSessionRow(session);
    return true;
  }

  async revokeAllSessions(
    currentUser: User & { jwtSessionId?: string | null },
    keepCurrentSession = true,
  ): Promise<number> {
    const rows = await this.authSessionRepository.find({
      where: {
        userId: currentUser.id,
        revokedAt: IsNull(),
      },
    });

    const currentSessionId = String(currentUser.jwtSessionId || '').trim();
    let count = 0;
    for (const row of rows) {
      if (keepCurrentSession && currentSessionId && row.id === currentSessionId) {
        continue;
      }
      await this.revokeSessionRow(row);
      count += 1;
    }
    return count;
  }

  async validateSessionFromToken(
    userId: string,
    sessionId?: string | null,
  ): Promise<boolean> {
    const sid = String(sessionId || '').trim();
    if (!sid) return false;
    const row = await this.getActiveSessionById(userId, sid);
    return Boolean(row);
  }
}
