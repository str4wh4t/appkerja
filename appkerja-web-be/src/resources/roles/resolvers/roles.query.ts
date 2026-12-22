import { Resolver, Query, Args, Int } from '@nestjs/graphql';
import { ForbiddenException, UseGuards } from '@nestjs/common';
import { SUPERADMIN_ROLE_CODE } from '../entities/role.entity.js';
import { RolesService } from '../roles.service.js';
import { Role } from '../entities/role.entity.js';
import { PermissionsGuard } from '../../auth/guards/index.js';
import { CurrentUser, Permissions } from '../../auth/decorators/index.js';
import { User } from '../../users/entities/user.entity.js';

@Resolver(() => Role)
export class RolesQuery {
  constructor(private readonly rolesService: RolesService) {}

  @Query(() => [Role], {
    name: 'rolesFindAll',
    description:
      'Daftar role untuk UI permission / matrix; role superadmin tidak disertakan (ditangani terpisah).',
  })
  @UseGuards(PermissionsGuard)
  @Permissions('roles.read', 'permissions.read')
  async findAll(@CurrentUser() viewer: User): Promise<Role[]> {
    return this.rolesService.findAll(viewer.activeTenantId);
  }

  @Query(() => Role, { name: 'rolesFindOne', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('roles.read', 'permissions.read')
  async findOne(
    @CurrentUser() viewer: User,
    @Args('id', { type: () => Int, nullable: true }) id?: number,
    @Args('code', { type: () => String, nullable: true }) code?: string,
  ): Promise<Role | null> {
    if (id != null) {
      return this.rolesService.findOne(id, viewer.activeTenantId);
    }
    if (code != null) {
      const role = await this.rolesService.findByCode(code);
      if (!role) {
        return null;
      }
      return this.rolesService.findOne(role.id, viewer.activeTenantId);
    }
    return null;
  }

  @Query(() => String, {
    name: 'rolesExportPermissions',
    description:
      'Cadangan JSON izin role pada tenant aktif. Hanya role sesi superadmin.',
  })
  @UseGuards(PermissionsGuard)
  @Permissions('roles.read')
  async rolesExportPermissions(@CurrentUser() viewer: User): Promise<string> {
    if (viewer.activeRoleCode !== SUPERADMIN_ROLE_CODE) {
      throw new ForbiddenException(
        'Only users with the superadmin role can assign role permissions.',
      );
    }
    return this.rolesService.exportPermissions(viewer.activeTenantId);
  }

  @Query(() => String, {
    name: 'rolesExportRolePermissions',
    description:
      'Cadangan JSON izin satu role pada tenant aktif. Hanya role sesi superadmin.',
  })
  @UseGuards(PermissionsGuard)
  @Permissions('roles.read')
  async rolesExportRolePermissions(
    @CurrentUser() viewer: User,
    @Args('roleId', { type: () => Int }) roleId: number,
  ): Promise<string> {
    if (viewer.activeRoleCode !== SUPERADMIN_ROLE_CODE) {
      throw new ForbiddenException(
        'Only users with the superadmin role can assign role permissions.',
      );
    }
    return this.rolesService.exportRolePermissions(
      roleId,
      viewer.activeTenantId,
    );
  }
}
