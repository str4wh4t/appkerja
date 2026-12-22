import { Resolver, Query, Args, Int } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { PermissionsService } from '../permissions.service.js';
import { Permission } from '../entities/permission.entity.js';
import { PermissionsGuard } from '../../auth/guards/index.js';
import { Permissions } from '../../auth/decorators/index.js';

@Resolver(() => Permission)
export class PermissionsQuery {
  constructor(private readonly permissionsService: PermissionsService) {}

  @Query(() => [Permission], { name: 'permissionsFindAll' })
  @UseGuards(PermissionsGuard)
  @Permissions('permissions.read')
  async findAll(): Promise<Permission[]> {
    return this.permissionsService.findAll();
  }

  @Query(() => Permission, { name: 'permissionsFindOne', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('permissions.read')
  async findOne(
    @Args('id', { type: () => Int, nullable: true }) id?: number,
    @Args('code', { type: () => String, nullable: true }) code?: string,
  ): Promise<Permission | null> {
    if (id != null) {
      return this.permissionsService.findOne(id);
    }
    if (code != null) {
      return this.permissionsService.findByCode(code);
    }
    return null;
  }

  @Query(() => [Permission], { name: 'permissionsFindByResource' })
  @UseGuards(PermissionsGuard)
  @Permissions('permissions.read')
  async findByResource(
    @Args('resource') resource: string,
  ): Promise<Permission[]> {
    return this.permissionsService.findByResource(resource);
  }

  @Query(() => [Permission], { name: 'permissionsFindByAction' })
  @UseGuards(PermissionsGuard)
  @Permissions('permissions.read')
  async findByAction(
    @Args('action') action: string,
  ): Promise<Permission[]> {
    return this.permissionsService.findByAction(action);
  }
}
