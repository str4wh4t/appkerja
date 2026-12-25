import { Field, Int, ObjectType } from '@nestjs/graphql';
import { BlogPage } from '../entities/blog-page.entity.js';

@ObjectType()
export class BlogPagePaginationResponse {
  @Field(() => [BlogPage]) data: BlogPage[];
  @Field(() => Int) total: number;
  @Field(() => Int) page: number;
  @Field(() => Int) limit: number;
  @Field(() => Int) totalPages: number;
  @Field() hasNextPage: boolean;
  @Field() hasPreviousPage: boolean;
}
