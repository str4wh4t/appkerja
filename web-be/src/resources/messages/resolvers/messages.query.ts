import { Resolver, Query, Args, ID } from '@nestjs/graphql';
import { MessagesService } from '../messages.service.js';
import { MessageThread } from '../entities/message-thread.entity.js';
import {
  MessageRecipientPaginationInput,
  MessageRecipientPaginationResponse,
  MessageThreadDetail,
  MessageThreadPaginationInput,
  MessageThreadPaginationResponse,
} from '../dto/index.js';
import { CurrentUser } from '../../auth/decorators/index.js';
import { User } from '../../users/entities/user.entity.js';

@Resolver(() => MessageThread)
export class MessagesQuery {
  constructor(private readonly messagesService: MessagesService) {}

  @Query(() => MessageThreadPaginationResponse, {
    name: 'messagesFindAllPaginated',
  })
  async findThreadsPaginated(
    @CurrentUser() currentUser: User,
    @Args('paginationInput', { nullable: true })
    paginationInput?: MessageThreadPaginationInput,
  ): Promise<MessageThreadPaginationResponse> {
    return this.messagesService.findThreadsPaginated(
      currentUser,
      paginationInput?.page || 1,
      paginationInput?.limit || 10,
      paginationInput?.search,
      paginationInput?.folder || 'inbox',
    );
  }

  @Query(() => MessageThreadDetail, { name: 'messagesFindThread' })
  async findThread(
    @CurrentUser() currentUser: User,
    @Args('threadId', { type: () => ID }) threadId: string,
  ): Promise<MessageThreadDetail> {
    return this.messagesService.findThread(currentUser, threadId);
  }

  @Query(() => MessageRecipientPaginationResponse, {
    name: 'messageRecipientsFindAllPaginated',
  })
  async findRecipientsPaginated(
    @CurrentUser() currentUser: User,
    @Args('paginationInput', { nullable: true })
    paginationInput?: MessageRecipientPaginationInput,
  ): Promise<MessageRecipientPaginationResponse> {
    return this.messagesService.findRecipientsPaginated(
      currentUser,
      paginationInput?.page || 1,
      paginationInput?.limit || 100,
      paginationInput?.search,
    );
  }
}
