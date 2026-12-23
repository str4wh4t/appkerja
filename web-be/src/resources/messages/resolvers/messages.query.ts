import { Resolver, Query, Args, ID, ObjectType, Field, Float, Int } from '@nestjs/graphql';
import { ConfigService } from '@nestjs/config';
import { getDocumentUploadMaxFromConfig } from '../../../storage/upload.service.js';
import { MESSAGE_ATTACHMENT_MAX_COUNT } from '../messages.constants.js';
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

@ObjectType()
class MessageAttachmentLimits {
  @Field(() => Int)
  maxCount: number;

  @Field(() => Float)
  maxBytes: number;
}

@Resolver(() => MessageThread)
export class MessagesQuery {
  constructor(
    private readonly messagesService: MessagesService,
    private readonly configService: ConfigService,
  ) {}

  @Query(() => MessageAttachmentLimits, { name: 'messagesAttachmentLimits' })
  attachmentLimits(@CurrentUser() currentUser: User): MessageAttachmentLimits {
    this.messagesService.requireSession(currentUser);
    return {
      maxCount: MESSAGE_ATTACHMENT_MAX_COUNT,
      maxBytes: getDocumentUploadMaxFromConfig(this.configService).maxBytes,
    };
  }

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
