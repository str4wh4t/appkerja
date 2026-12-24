import { Field, ID, InputType } from '@nestjs/graphql';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { CMS_PAGE_CONTENT_MAX, CMS_PAGE_SEO_DESCRIPTION_MAX, CMS_PAGE_SEO_TITLE_MAX, CMS_PAGE_SLUG_MAX, CMS_PAGE_SLUG_PATTERN, CMS_PAGE_STATUSES, CMS_PAGE_TITLE_MAX } from '../pages.constants.js';

@InputType()
export class PageUpdateInput {
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(CMS_PAGE_TITLE_MAX)
  title?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(CMS_PAGE_SLUG_MAX)
  @Matches(CMS_PAGE_SLUG_PATTERN)
  slug?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  parentId?: string | null;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(CMS_PAGE_CONTENT_MAX)
  content?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsIn([...CMS_PAGE_STATUSES])
  status?: string;

  @Field(() => Date, { nullable: true })
  @IsOptional()
  publishedAt?: Date | null;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(CMS_PAGE_SEO_TITLE_MAX)
  seoTitle?: string | null;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(CMS_PAGE_SEO_DESCRIPTION_MAX)
  seoDescription?: string | null;
}
