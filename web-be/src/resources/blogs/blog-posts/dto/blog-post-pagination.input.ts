import { InputType, Field, Int, ID } from '@nestjs/graphql';
import {
  IsOptional,
  Min,
  Max,
  IsBoolean,
  IsIn,
  IsUUID,
} from 'class-validator';
import { BLOG_POST_STATUSES } from '../blog-posts.constants.js';

@InputType()
export class BlogPostPaginationInput {
  @Field(() => Int, { nullable: true, defaultValue: 1 })
  @IsOptional()
  @Min(1)
  page?: number = 1;

  @Field(() => Int, { nullable: true, defaultValue: 10 })
  @IsOptional()
  @Min(1)
  @Max(250)
  limit?: number = 10;

  @Field({ nullable: true })
  @IsOptional()
  search?: string;

  @Field({ nullable: true, defaultValue: 'createdAt' })
  @IsOptional()
  sortBy?: string = 'createdAt';

  @Field({ nullable: true, defaultValue: true })
  @IsOptional()
  @IsBoolean()
  descending?: boolean = true;

  @Field({ nullable: true, defaultValue: false })
  @IsOptional()
  @IsBoolean()
  isDeleted?: boolean = false;

  @Field({ nullable: true })
  @IsOptional()
  @IsIn([...BLOG_POST_STATUSES])
  status?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  blogCategoryId?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  featured?: boolean;
}
