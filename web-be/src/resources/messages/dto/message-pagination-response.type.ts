import { ObjectType, Field, Int } from '@nestjs/graphql';
import { MessageThreadListItem } from './message-thread-list-item.type.js';
import { MessageParty } from './message-party.type.js';

@ObjectType()
export class MessageThreadPaginationResponse {
  @Field(() => [MessageThreadListItem])
  data: MessageThreadListItem[];

  @Field(() => Int)
  total: number;

  @Field(() => Int)
  page: number;

  @Field(() => Int)
  limit: number;

  @Field(() => Int)
  totalPages: number;

  @Field(() => Boolean)
  hasNextPage: boolean;

  @Field(() => Boolean)
  hasPreviousPage: boolean;
}

@ObjectType()
export class MessageRecipientPaginationResponse {
  @Field(() => [MessageParty])
  data: MessageParty[];

  @Field(() => Int)
  total: number;

  @Field(() => Int)
  page: number;

  @Field(() => Int)
  limit: number;

  @Field(() => Int)
  totalPages: number;

  @Field(() => Boolean)
  hasNextPage: boolean;

  @Field(() => Boolean)
  hasPreviousPage: boolean;
}
