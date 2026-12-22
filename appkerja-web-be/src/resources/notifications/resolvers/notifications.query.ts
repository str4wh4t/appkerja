import { Resolver, Query, Args, Int } from '@nestjs/graphql';
import { NotificationsService } from '../notifications.service.js';
import { Notification } from '../entities/notification.entity.js';
import {
  NotificationFindAllPaginationInput,
  NotificationPaginationResponse,
} from '../dto/index.js';
import { CurrentUser } from '../../auth/decorators/index.js';
import { User } from '../../users/entities/user.entity.js';

@Resolver(() => Notification)
export class NotificationsQuery {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Query(() => Int, { name: 'notificationsCountUnread' })
  async countUnread(@CurrentUser() currentUser: User): Promise<number> {
    return this.notificationsService.countUnread(currentUser.id);
  }

  @Query(() => NotificationPaginationResponse, {
    name: 'notificationsFindAllPaginated',
  })
  async findAllPaginated(
    @CurrentUser() currentUser: User,
    @Args('paginationInput', { nullable: true })
    paginationInput?: NotificationFindAllPaginationInput,
  ): Promise<NotificationPaginationResponse> {
    return this.notificationsService.findAllPaginated(
      currentUser.id,
      paginationInput?.page || 1,
      paginationInput?.limit || 10,
      paginationInput?.unreadOnly ?? false,
    );
  }
}
