import { ObjectType, Field, Int } from '@nestjs/graphql';
import { BlogPost } from '../entities/blog-post.entity.js';

@ObjectType()
export class BlogPostPaginationResponse {
  @Field(() => [BlogPost])
  data: BlogPost[];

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
