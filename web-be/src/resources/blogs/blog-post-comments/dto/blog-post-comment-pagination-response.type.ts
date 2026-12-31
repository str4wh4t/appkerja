import { Field, Int, ObjectType } from '@nestjs/graphql';
import { BlogPostComment } from '../entities/blog-post-comment.entity.js';

@ObjectType()
export class BlogPostCommentPaginationResponse {
  @Field(() => [BlogPostComment])
  data: BlogPostComment[];

  @Field(() => Int)
  total: number;

  @Field(() => Int)
  page: number;

  @Field(() => Int)
  limit: number;

  @Field(() => Int)
  totalPages: number;

  @Field()
  hasNextPage: boolean;

  @Field()
  hasPreviousPage: boolean;
}
