import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User, UserStatus } from './entities/index.js';
import { UsersService } from './users.service.js';
import { UsersQuery, UsersMutation } from './resolvers/index.js';
import { Role } from '../roles/entities/role.entity.js';
import { StorageModule } from '../../storage/storage.module.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { UserTenant } from '../tenants/entities/user-tenant.entity.js';
import { UserRole } from '../user-roles/entities/user-role.entity.js';
import { RolePermission } from '../permissions/entities/role-permission.entity.js';
import { Unit } from '../units/entities/unit.entity.js';
import { EmailModule } from '../email/email.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      UserStatus,
      Role,
      Tenant,
      UserTenant,
      UserRole,
      RolePermission,
      Unit,
    ]),
    StorageModule,
    EmailModule,
  ],
  providers: [UsersService, UsersQuery, UsersMutation],
  exports: [TypeOrmModule, UsersService],
})
export class UsersModule {}
