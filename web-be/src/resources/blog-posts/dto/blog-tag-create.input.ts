import { InputType, Field } from '@nestjs/graphql';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  BLOG_SLUG_PATTERN,
  BLOG_TAG_NAME_MAX,
  BLOG_TAG_SLUG_MAX,
} from '../blog-posts.constants.js';

@InputType()
export class BlogTagCreateInput {
  @Field()
  @IsNotEmpty()
  @IsString()
  @MaxLength(BLOG_TAG_NAME_MAX)
  name: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BLOG_TAG_SLUG_MAX)
  @Matches(BLOG_SLUG_PATTERN, {
    message:
      'Slug may contain only lowercase letters, numbers, and hyphens.',
  })
  slug?: string;
}
