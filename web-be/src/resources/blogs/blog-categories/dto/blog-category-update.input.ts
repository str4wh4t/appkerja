import { InputType, Field, ID } from '@nestjs/graphql';
import { IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import {
  BLOG_CATEGORY_NAME_MAX,
  BLOG_CATEGORY_SLUG_MAX,
} from '../blog-categories.constants.js';
import { BLOG_SLUG_PATTERN } from '../../shared/blog-slug.constants.js';

@InputType()
export class BlogCategoryUpdateInput {
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  parentId?: string | null;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BLOG_CATEGORY_NAME_MAX)
  name?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BLOG_CATEGORY_SLUG_MAX)
  @Matches(BLOG_SLUG_PATTERN, {
    message:
      'Slug may contain only lowercase letters, numbers, and hyphens.',
  })
  slug?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  description?: string | null;
}
