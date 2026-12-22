import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Message, MessageAttachment, MessageThread } from './entities/index.js';
import { MessagesService } from './messages.service.js';
import { MessagesQuery, MessagesMutation } from './resolvers/index.js';
import { User } from '../users/entities/user.entity.js';
import { UserTenant } from '../tenants/entities/user-tenant.entity.js';
import { UserRole } from '../user-roles/entities/user-role.entity.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { StorageModule } from '../../storage/storage.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MessageThread,
      Message,
      MessageAttachment,
      User,
      UserTenant,
      UserRole,
      Tenant,
    ]),
    StorageModule,
    NotificationsModule,
  ],
  providers: [MessagesService, MessagesQuery, MessagesMutation],
  exports: [TypeOrmModule, MessagesService],
})
export class MessagesModule {}
