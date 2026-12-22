import { Resolver, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { MessagesService } from '../messages.service.js';
import { MessageDetail, MessageSaveDraftInput, MessageSendInput } from '../dto/index.js';
import { CurrentUser } from '../../auth/decorators/index.js';
import { User } from '../../users/entities/user.entity.js';
import { GraphqlThrottlerGuard } from '../../auth/guards/graphql-throttler.guard.js';
import { readMessagesRateLimits } from '../messages-rate-limit.js';

const {
  sendMax: MESSAGES_SEND_RATE_LIMIT_MAX,
  windowMs: MESSAGES_SEND_RATE_LIMIT_WINDOW_MS,
} = readMessagesRateLimits();

@Resolver()
export class MessagesMutation {
  constructor(private readonly messagesService: MessagesService) {}

  @Mutation(() => MessageDetail, { name: 'messagesSaveDraft' })
  async saveDraft(
    @CurrentUser() currentUser: User,
    @Args('messageSaveDraftInput') input: MessageSaveDraftInput,
  ): Promise<MessageDetail> {
    return this.messagesService.saveDraft(currentUser, input);
  }

  @Mutation(() => MessageDetail, { name: 'messagesSend' })
  @UseGuards(GraphqlThrottlerGuard)
  @Throttle({
    default: {
      limit: MESSAGES_SEND_RATE_LIMIT_MAX,
      ttl: MESSAGES_SEND_RATE_LIMIT_WINDOW_MS,
    },
  })
  async send(
    @CurrentUser() currentUser: User,
    @Args('messageSendInput') input: MessageSendInput,
  ): Promise<MessageDetail> {
    return this.messagesService.send(currentUser, input);
  }

  @Mutation(() => MessageDetail, { name: 'messagesMarkAsRead' })
  async markAsRead(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<MessageDetail> {
    return this.messagesService.markAsRead(currentUser, id);
  }

  @Mutation(() => Boolean, { name: 'messagesDeleteDraft' })
  async deleteDraft(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<boolean> {
    return this.messagesService.deleteDraft(currentUser, id);
  }

  @Mutation(() => Boolean, { name: 'messagesDeleteDraftAttachment' })
  async deleteDraftAttachment(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<boolean> {
    return this.messagesService.deleteDraftAttachment(currentUser, id);
  }
}
