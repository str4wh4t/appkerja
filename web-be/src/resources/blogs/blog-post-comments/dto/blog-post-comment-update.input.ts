import { Field, ID, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';
import { BLOG_POST_COMMENT_BODY_MAX } from '../blog-post-comments.constants.js';

@InputType()
export class BlogPostCommentUpdateInput {
  @Field(() => ID)
  @IsUUID()
  id: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(BLOG_POST_COMMENT_BODY_MAX)
  body: string;
}
