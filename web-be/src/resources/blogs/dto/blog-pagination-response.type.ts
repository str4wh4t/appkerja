import { ObjectType, Field, Int } from '@nestjs/graphql';
import { Blog } from '../entities/blog.entity.js';

@ObjectType()
export class BlogPaginationResponse {
  @Field(() => [Blog])
  data: Blog[];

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
