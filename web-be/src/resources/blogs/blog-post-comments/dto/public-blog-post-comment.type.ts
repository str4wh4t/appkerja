import { Field, ID, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class PublicBlogPostComment {
  @Field(() => ID)
  id: string;

  @Field(() => ID, { nullable: true })
  parentId: string | null;

  @Field()
  authorName: string;

  @Field()
  body: string;

  @Field()
  createdAt: Date;

  @Field(() => Int)
  depth: number;

  @Field(() => [PublicBlogPostComment])
  children: PublicBlogPostComment[];
}

@ObjectType()
export class BlogPostCommentCreateResult {
  @Field(() => ID)
  id: string;
}

@ObjectType()
export class PublicBlogPostCommentThread {
  @Field()
  commentsEnabled: boolean;

  @Field(() => Int)
  maxDepth: number;

  @Field(() => [PublicBlogPostComment])
  comments: PublicBlogPostComment[];
}
