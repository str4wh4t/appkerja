import { ObjectType, Field, Int } from '@nestjs/graphql';
import { Notification } from '../entities/notification.entity.js';

@ObjectType()
export class NotificationPaginationResponse {
  @Field(() => [Notification])
  data: Notification[];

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
