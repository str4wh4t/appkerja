import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import { Role, SUPERADMIN_ROLE_CODE } from './entities/role.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';
import { RolePermission } from '../permissions/entities/role-permission.entity.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { UsersService } from '../users/users.service.js';

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role)
    private readonly roleRepository: Repository<Role>,
    @InjectRepository(Permission)
    private readonly permissionRepository: Repository<Permission>,
    @InjectRepository(RolePermission)
    private readonly rolePermissionRepository: Repository<RolePermission>,
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
    private readonly usersService: UsersService,
  ) {}

  async findAll(tenantId?: string | null): Promise<Role[]> {
    const roles = await this.roleRepository.find({
      where: { code: Not(SUPERADMIN_ROLE_CODE) },
      order: { code: 'ASC' },
    });
    if (!tenantId) {
      return roles;
    }
    return Promise.all(roles.map((role) => this.attachPermissions(role, tenantId)));
  }

  async findOne(id: number, tenantId?: string | null): Promise<Role | null> {
    const role = await this.roleRepository.findOne({ where: { id } });
    if (!role || !tenantId) {
      return role;
    }
    return this.attachPermissions(role, tenantId);
  }

  async findByCode(code: string): Promise<Role | null> {
    return this.roleRepository.findOne({ where: { code } });
  }

  async assignPermissions(
    roleId: number,
    permissionIds: number[],
    tenantId?: string | null,
  ): Promise<Role | null> {
    const activeTenantId = tenantId?.trim() ?? '';
    if (!activeTenantId) {
      throw new BadRequestException('tenantId wajib diisi untuk assign permissions');
    }
    const tenant = await this.tenantRepository.findOne({
      where: { id: activeTenantId },
    });
    if (!tenant) {
      throw new BadRequestException('tenantId tidak valid');
    }
    const role = await this.roleRepository.findOne({ where: { id: roleId } });
    if (!role) {
      return null;
    }
    if (role.code === SUPERADMIN_ROLE_CODE) {
      throw new BadRequestException(
        'Izin superadmin tidak disimpan. Akses superadmin melewati daftar permission.',
      );
    }

    const uniqueIds = await this.resolvePermissionIds(permissionIds);
    await this.replaceRolePermissions(roleId, uniqueIds, activeTenantId);
    await this.usersService.invalidateUserCacheForUsersHavingRole(roleId);
    return this.attachPermissions(role, activeTenantId);
  }

  async assignPermissionsForAllTenants(
    roleId: number,
    permissionIds: number[],
    activeTenantId?: string | null,
  ): Promise<Role | null> {
    const tenantId = activeTenantId?.trim() ?? '';
    if (!tenantId) {
      throw new BadRequestException('tenantId wajib diisi untuk assign permissions');
    }
    const tenant = await this.tenantRepository.findOne({
      where: { id: tenantId },
    });
    if (!tenant) {
      throw new BadRequestException('tenantId tidak valid');
    }
    const role = await this.requireAssignableRole(roleId);
    if (!role) {
      return null;
    }
    const uniqueIds = await this.resolvePermissionIds(permissionIds);
    const tenants = await this.tenantRepository.find({
      where: { deletedAt: IsNull() },
      select: ['id'],
    });
    for (const tenant of tenants) {
      await this.replaceRolePermissions(roleId, uniqueIds, tenant.id);
    }
    await this.usersService.invalidateUserCacheForUsersHavingRole(roleId);
    return this.attachPermissions(role, tenantId);
  }

  async exportPermissions(tenantId?: string | null): Promise<string> {
    const activeTenantId = tenantId?.trim() ?? '';
    if (!activeTenantId) {
      throw new BadRequestException('tenantId wajib diisi untuk assign permissions');
    }
    const tenant = await this.tenantRepository.findOne({
      where: { id: activeTenantId },
    });
    if (!tenant) {
      throw new BadRequestException('tenantId tidak valid');
    }

    const roles = await this.roleRepository.find({
      where: { code: Not(SUPERADMIN_ROLE_CODE) },
      order: { code: 'ASC' },
    });
    const exportedRoles: Array<{ roleCode: string; permissionCodes: string[] }> =
      [];
    for (const role of roles) {
      exportedRoles.push({
        roleCode: role.code,
        permissionCodes: await this.listPermissionCodes(role.id, activeTenantId),
      });
    }

    return JSON.stringify(
      {
        tenantCode: tenant.code,
        exportedAt: new Date().toISOString(),
        roles: exportedRoles,
      },
      null,
      2,
    );
  }

  async importPermissions(
    payload: string,
    tenantId?: string | null,
  ): Promise<boolean> {
    const activeTenantId = tenantId?.trim() ?? '';
    if (!activeTenantId) {
      throw new BadRequestException('tenantId wajib diisi untuk assign permissions');
    }
    const tenant = await this.tenantRepository.findOne({
      where: { id: activeTenantId },
    });
    if (!tenant) {
      throw new BadRequestException('tenantId tidak valid');
    }

    const parsed = this.parsePermissionBackup(payload);
    const permissionRows = await this.permissionRepository.find();
    const permissionByCode = new Map(
      permissionRows.map((permission) => [permission.code, permission]),
    );

    for (const item of parsed.roles) {
      const roleCode = String(item.roleCode || '').trim();
      if (!roleCode) {
        throw new BadRequestException('Role code is required');
      }
      if (roleCode === SUPERADMIN_ROLE_CODE) {
        throw new BadRequestException(
          'Izin superadmin tidak disimpan. Akses superadmin melewati daftar permission.',
        );
      }
      const role = await this.roleRepository.findOne({ where: { code: roleCode } });
      if (!role) {
        throw new BadRequestException(`Unknown role code: ${roleCode}`);
      }
      const permissionIds: number[] = [];
      for (const rawCode of item.permissionCodes ?? []) {
        const code = String(rawCode || '').trim();
        const permission = permissionByCode.get(code);
        if (!permission) {
          throw new BadRequestException(`Unknown permission code: ${code}`);
        }
        permissionIds.push(permission.id);
      }
      await this.replaceRolePermissions(
        role.id,
        [...new Set(permissionIds)],
        activeTenantId,
      );
      await this.usersService.invalidateUserCacheForUsersHavingRole(role.id);
    }

    return true;
  }

  async exportRolePermissions(
    roleId: number,
    tenantId?: string | null,
  ): Promise<string> {
    const tenant = await this.requireActiveTenant(tenantId);
    const role = await this.requireAssignableRole(roleId);
    if (!role) {
      throw new BadRequestException('Role not found');
    }
    return JSON.stringify(
      {
        tenantCode: tenant.code,
        exportedAt: new Date().toISOString(),
        roleCode: role.code,
        permissionCodes: await this.listPermissionCodes(role.id, tenant.id),
      },
      null,
      2,
    );
  }

  async importRolePermissions(
    roleId: number,
    payload: string,
    tenantId?: string | null,
  ): Promise<boolean> {
    const tenant = await this.requireActiveTenant(tenantId);
    const role = await this.requireAssignableRole(roleId);
    if (!role) {
      throw new BadRequestException('Role not found');
    }
    const permissionCodes = this.parseRolePermissionBackup(payload, role.code);
    const permissionIds = await this.resolvePermissionCodes(permissionCodes);
    await this.replaceRolePermissions(role.id, permissionIds, tenant.id);
    await this.usersService.invalidateUserCacheForUsersHavingRole(role.id);
    return true;
  }

  private async requireActiveTenant(tenantId?: string | null): Promise<Tenant> {
    const activeTenantId = tenantId?.trim() ?? '';
    if (!activeTenantId) {
      throw new BadRequestException('tenantId wajib diisi untuk assign permissions');
    }
    const tenant = await this.tenantRepository.findOne({
      where: { id: activeTenantId },
    });
    if (!tenant) {
      throw new BadRequestException('tenantId tidak valid');
    }
    return tenant;
  }

  private async listPermissionCodes(
    roleId: number,
    tenantId: string,
  ): Promise<string[]> {
    const rows = await this.rolePermissionRepository.find({
      where: { roleId, tenantId },
      relations: ['permission'],
    });
    return rows
      .map((row) => row.permission?.code)
      .filter((code): code is string => Boolean(code))
      .sort((left, right) => left.localeCompare(right));
  }

  private async resolvePermissionCodes(permissionCodes: string[]): Promise<number[]> {
    const permissionRows = await this.permissionRepository.find();
    const permissionByCode = new Map(
      permissionRows.map((permission) => [permission.code, permission]),
    );
    const permissionIds: number[] = [];
    for (const rawCode of permissionCodes) {
      const code = String(rawCode || '').trim();
      const permission = permissionByCode.get(code);
      if (!permission) {
        throw new BadRequestException(`Unknown permission code: ${code}`);
      }
      permissionIds.push(permission.id);
    }
    return [...new Set(permissionIds)];
  }

  private async requireAssignableRole(roleId: number): Promise<Role | null> {
    const role = await this.roleRepository.findOne({ where: { id: roleId } });
    if (!role) {
      return null;
    }
    if (role.code === SUPERADMIN_ROLE_CODE) {
      throw new BadRequestException(
        'Izin superadmin tidak disimpan. Akses superadmin melewati daftar permission.',
      );
    }
    return role;
  }

  private async resolvePermissionIds(permissionIds: number[]): Promise<number[]> {
    const uniqueIds = [...new Set(permissionIds ?? [])];
    if (uniqueIds.length) {
      const found = await this.permissionRepository.find({
        where: { id: In(uniqueIds) },
      });
      if (found.length !== uniqueIds.length) {
        throw new BadRequestException('Satu atau lebih permission id tidak valid');
      }
    }
    return uniqueIds;
  }

  private async replaceRolePermissions(
    roleId: number,
    permissionIds: number[],
    tenantId: string,
  ): Promise<void> {
    await this.rolePermissionRepository.delete({ roleId, tenantId });
    for (const permissionId of permissionIds) {
      await this.rolePermissionRepository.save(
        this.rolePermissionRepository.create({
          roleId,
          permissionId,
          tenantId,
        }),
      );
    }
  }

  private parseRolePermissionBackup(payload: string, roleCode: string): string[] {
    let parsed: unknown;
    try {
      parsed = JSON.parse(String(payload || ''));
    } catch {
      throw new BadRequestException('Permission backup is not valid JSON');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new BadRequestException('Permission backup is not valid JSON');
    }
    const backup = parsed as {
      roleCode?: unknown;
      permissionCodes?: unknown;
      roles?: unknown;
    };
    if (Array.isArray(backup.roles)) {
      const match = backup.roles.find((item) => {
        if (!item || typeof item !== 'object') return false;
        return String((item as { roleCode?: unknown }).roleCode || '').trim() === roleCode;
      }) as { permissionCodes?: unknown } | undefined;
      if (!match) {
        throw new BadRequestException(
          `Permission backup does not include role: ${roleCode}`,
        );
      }
      if (!Array.isArray(match.permissionCodes)) {
        throw new BadRequestException(
          'Permission backup role rows must include permissionCodes',
        );
      }
      return match.permissionCodes.map((code) => String(code || ''));
    }
    const backupRoleCode = String(backup.roleCode || '').trim();
    if (!backupRoleCode || !Array.isArray(backup.permissionCodes)) {
      throw new BadRequestException(
        'Permission backup must include roleCode and permissionCodes',
      );
    }
    if (backupRoleCode !== roleCode) {
      throw new BadRequestException(
        `Permission backup is for role ${backupRoleCode}`,
      );
    }
    return backup.permissionCodes.map((code) => String(code || ''));
  }

  private parsePermissionBackup(payload: string): {
    roles: Array<{ roleCode: string; permissionCodes: string[] }>;
  } {
    let parsed: unknown;
    try {
      parsed = JSON.parse(String(payload || ''));
    } catch {
      throw new BadRequestException('Permission backup is not valid JSON');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new BadRequestException('Permission backup is not valid JSON');
    }
    const roles = (parsed as { roles?: unknown }).roles;
    if (!Array.isArray(roles)) {
      throw new BadRequestException('Permission backup must include a roles list');
    }
    return {
      roles: roles.map((item) => {
        if (!item || typeof item !== 'object') {
          throw new BadRequestException('Permission backup has an invalid role row');
        }
        const row = item as { roleCode?: unknown; permissionCodes?: unknown };
        if (!Array.isArray(row.permissionCodes)) {
          throw new BadRequestException(
            'Permission backup role rows must include permissionCodes',
          );
        }
        return {
          roleCode: String(row.roleCode || ''),
          permissionCodes: row.permissionCodes.map((code) => String(code || '')),
        };
      }),
    };
  }

  private async attachPermissions(role: Role, tenantId: string): Promise<Role> {
    const rows = await this.rolePermissionRepository.find({
      where: { roleId: role.id, tenantId },
      relations: ['permission'],
    });
    role.permissions = rows
      .map((row) => row.permission)
      .filter((permission): permission is Permission => Boolean(permission));
    return role;
  }
}
