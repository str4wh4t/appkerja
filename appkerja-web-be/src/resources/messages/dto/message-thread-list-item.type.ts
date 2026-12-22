import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { MessageParty } from './message-party.type.js';

@ObjectType()
export class MessageThreadListItem {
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

  @Field(() => String, { nullable: true })
  preview: string | null;

  @Field(() => Int)
  unreadCount: number;

  @Field()
  canReply: boolean;

  @Field(() => ID, { nullable: true })
  draftId: string | null;

  @Field()
  updatedAt: Date;
}
