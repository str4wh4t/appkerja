import { ObjectType, Field, ID } from '@nestjs/graphql';
import { Message } from '../entities/message.entity.js';
import { MessageAttachment } from '../entities/message-attachment.entity.js';
import { MessageParty } from './message-party.type.js';

@ObjectType()
export class MessageDetail extends Message {
  @Field(() => MessageParty)
  sender: MessageParty;

  @Field(() => MessageParty)
  recipient: MessageParty;

  @Field(() => [MessageAttachment])
  attachments: MessageAttachment[];
}

@ObjectType()
export class MessageThreadDetail {
  @Field(() => ID)
  id: string;

  @Field(() => ID)
  tenantId: string;

  @Field(() => String, { nullable: true })
  tenantCode: string | null;

  @Field(() => String, { nullable: true })
  tenantName: string | null;

  @Field()
  subject: string;

  @Field(() => MessageParty)
  counterpart: MessageParty;

  @Field()
  canReply: boolean;

  @Field(() => [MessageDetail])
  messages: MessageDetail[];
}
