import { Field, ID, InputType } from '@nestjs/graphql';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import {
  BLOG_POST_COMMENT_BODY_MAX,
  BLOG_POST_COMMENT_EMAIL_MAX,
  BLOG_POST_COMMENT_HONEYPOT_MAX,
  BLOG_POST_COMMENT_NAME_MAX,
} from '../blog-post-comments.constants.js';

@InputType()
export class BlogPostCommentCreateInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  tenantCode: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  postSlug: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  parentId?: string | null;

  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(BLOG_POST_COMMENT_NAME_MAX)
  authorName: string;

  @Field()
  @IsEmail()
  @MaxLength(BLOG_POST_COMMENT_EMAIL_MAX)
  authorEmail: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(BLOG_POST_COMMENT_BODY_MAX)
  body: string;

  /** Hidden honeypot field; must stay empty for legitimate submissions. */
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BLOG_POST_COMMENT_HONEYPOT_MAX)
  companyWebsite?: string | null;
}
