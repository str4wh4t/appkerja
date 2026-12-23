import { ObjectType, Field, Int } from '@nestjs/graphql';
import { BlogCategory } from '../entities/blog-category.entity.js';

@ObjectType()
export class BlogCategoryPaginationResponse {
  @Field(() => [BlogCategory])
  data: BlogCategory[];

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
