import { Resolver, Mutation, Args, ID } from '@nestjs/graphql';
import { NotificationsService } from '../notifications.service.js';
import { Notification } from '../entities/notification.entity.js';
import { CurrentUser } from '../../auth/decorators/index.js';
import { User } from '../../users/entities/user.entity.js';

@Resolver(() => Notification)
export class NotificationsMutation {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Mutation(() => Notification, { name: 'notificationsMarkAsRead' })
  async markAsRead(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<Notification> {
    return this.notificationsService.markAsRead(currentUser.id, id);
  }

  @Mutation(() => Boolean, { name: 'notificationsMarkAllAsRead' })
  async markAllAsRead(@CurrentUser() currentUser: User): Promise<boolean> {
    return this.notificationsService.markAllAsRead(currentUser.id);
  }
}
