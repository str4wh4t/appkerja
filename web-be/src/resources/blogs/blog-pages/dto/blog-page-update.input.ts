import { Field, ID, InputType } from '@nestjs/graphql';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { BLOG_PAGE_CONTENT_MAX, BLOG_PAGE_SEO_DESCRIPTION_MAX, BLOG_PAGE_SEO_TITLE_MAX, BLOG_PAGE_SLUG_MAX, BLOG_PAGE_SLUG_PATTERN, BLOG_PAGE_STATUSES, BLOG_PAGE_TITLE_MAX } from '../blog-pages.constants.js';

@InputType()
export class BlogPageUpdateInput {
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(BLOG_PAGE_TITLE_MAX)
  title?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BLOG_PAGE_SLUG_MAX)
  @Matches(BLOG_PAGE_SLUG_PATTERN)
  slug?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  parentId?: string | null;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(BLOG_PAGE_CONTENT_MAX)
  content?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageAlt?: string | null;

  @Field({ nullable: true })
  @IsOptional()
  @IsIn([...BLOG_PAGE_STATUSES])
  status?: string;

  @Field(() => Date, { nullable: true })
  @IsOptional()
  publishedAt?: Date | null;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BLOG_PAGE_SEO_TITLE_MAX)
  seoTitle?: string | null;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BLOG_PAGE_SEO_DESCRIPTION_MAX)
  seoDescription?: string | null;
}
