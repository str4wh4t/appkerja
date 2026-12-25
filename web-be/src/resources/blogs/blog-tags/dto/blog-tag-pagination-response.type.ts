import { ObjectType, Field, Int } from '@nestjs/graphql';
import { BlogTag } from '../entities/blog-tag.entity.js';

@ObjectType()
export class BlogTagPaginationResponse {
  @Field(() => [BlogTag])
  data: BlogTag[];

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
