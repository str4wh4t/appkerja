import { Resolver, Mutation, Args, Int } from '@nestjs/graphql';
import { ForbiddenException, UseGuards } from '@nestjs/common';
import { RolesService } from '../roles.service.js';
import { Role, SUPERADMIN_ROLE_CODE } from '../entities/role.entity.js';
import { PermissionsGuard } from '../../auth/guards/index.js';
import { CurrentUser, Permissions } from '../../auth/decorators/index.js';
import { RoleAssignPermissionsInput } from '../dto/index.js';
import { User } from '../../users/entities/user.entity.js';

@Resolver(() => Role)
export class RolesMutation {
  constructor(private readonly rolesService: RolesService) {}

  @Mutation(() => Role, {
    name: 'rolesAssignPermissions',
    nullable: true,
  })
  @UseGuards(PermissionsGuard)
  /** Only `roles.read` is seeded for resource `roles`; mutation remains superadmin-only (see resolver check). */
  @Permissions('roles.read')
  async rolesAssignPermissions(
    @CurrentUser() currentUser: User,
    @Args('roleAssignPermissionsInput')
    roleAssignPermissionsInput: RoleAssignPermissionsInput,
  ): Promise<Role | null> {
    this.assertSuperadmin(currentUser);
    return this.rolesService.assignPermissions(
      roleAssignPermissionsInput.roleId,
      roleAssignPermissionsInput.permissionIds,
      currentUser.activeTenantId ?? null,
    );
  }

  @Mutation(() => Role, {
    name: 'rolesAssignPermissionsForAllTenants',
    nullable: true,
  })
  @UseGuards(PermissionsGuard)
  @Permissions('roles.read')
  async rolesAssignPermissionsForAllTenants(
    @CurrentUser() currentUser: User,
    @Args('roleAssignPermissionsInput')
    roleAssignPermissionsInput: RoleAssignPermissionsInput,
  ): Promise<Role | null> {
    this.assertSuperadmin(currentUser);
    return this.rolesService.assignPermissionsForAllTenants(
      roleAssignPermissionsInput.roleId,
      roleAssignPermissionsInput.permissionIds,
      currentUser.activeTenantId ?? null,
    );
  }

  @Mutation(() => Boolean, {
    name: 'rolesImportPermissions',
  })
  @UseGuards(PermissionsGuard)
  @Permissions('roles.read')
  async rolesImportPermissions(
    @CurrentUser() currentUser: User,
    @Args('payload', { type: () => String }) payload: string,
  ): Promise<boolean> {
    this.assertSuperadmin(currentUser);
    return this.rolesService.importPermissions(
      payload,
      currentUser.activeTenantId ?? null,
    );
  }

  @Mutation(() => Boolean, {
    name: 'rolesImportRolePermissions',
  })
  @UseGuards(PermissionsGuard)
  @Permissions('roles.read')
  async rolesImportRolePermissions(
    @CurrentUser() currentUser: User,
    @Args('roleId', { type: () => Int }) roleId: number,
    @Args('payload', { type: () => String }) payload: string,
  ): Promise<boolean> {
    this.assertSuperadmin(currentUser);
    return this.rolesService.importRolePermissions(
      roleId,
      payload,
      currentUser.activeTenantId ?? null,
    );
  }

  private assertSuperadmin(currentUser: User): void {
    if (currentUser.activeRoleCode !== SUPERADMIN_ROLE_CODE) {
      throw new ForbiddenException(
        'Only users with the superadmin role can assign role permissions.',
      );
    }
  }
}
