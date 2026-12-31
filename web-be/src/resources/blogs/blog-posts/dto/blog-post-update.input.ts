import { InputType, Field, ID } from '@nestjs/graphql';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  BLOG_POST_EXCERPT_MAX,
  BLOG_POST_SEO_DESCRIPTION_MAX,
  BLOG_POST_SEO_TITLE_MAX,
  BLOG_POST_SLUG_MAX,
  BLOG_POST_STATUSES,
  BLOG_POST_TITLE_MAX,
} from '../blog-posts.constants.js';
import { BLOG_SLUG_PATTERN } from '../../shared/blog-slug.constants.js';
import { BLOG_CONTENT_MAX } from '../../shared/blog-content.js';

@InputType()
export class BlogPostUpdateInput {
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BLOG_POST_TITLE_MAX)
  title?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BLOG_POST_SLUG_MAX)
  @Matches(BLOG_SLUG_PATTERN, {
    message:
      'Slug may contain only lowercase letters, numbers, and hyphens.',
  })
  slug?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BLOG_POST_EXCERPT_MAX)
  excerpt?: string | null;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BLOG_CONTENT_MAX)
  content?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageAlt?: string | null;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  blogCategoryId?: string | null;

  @Field(() => [ID], { nullable: true })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  blogTagIds?: string[];

  @Field({ nullable: true })
  @IsOptional()
  @IsIn([...BLOG_POST_STATUSES])
  status?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  featured?: boolean;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  commentsEnabled?: boolean;

  @Field(() => Date, { nullable: true })
  @IsOptional()
  publishedAt?: Date | null;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BLOG_POST_SEO_TITLE_MAX)
  seoTitle?: string | null;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BLOG_POST_SEO_DESCRIPTION_MAX)
  seoDescription?: string | null;
}
