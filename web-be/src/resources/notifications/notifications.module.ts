import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Notification } from './entities/notification.entity.js';
import { NotificationsService } from './notifications.service.js';
import {
  NotificationsQuery,
  NotificationsMutation,
} from './resolvers/index.js';

@Module({
  imports: [TypeOrmModule.forFeature([Notification])],
  providers: [NotificationsService, NotificationsQuery, NotificationsMutation],
  exports: [TypeOrmModule, NotificationsService],
})
export class NotificationsModule {}
