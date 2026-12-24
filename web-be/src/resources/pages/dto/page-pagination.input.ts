import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { IsBoolean, IsIn, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { CMS_PAGE_STATUSES } from '../pages.constants.js';

@InputType()
export class PagePaginationInput {
  @Field(() => Int, { nullable: true, defaultValue: 1 })
  @IsOptional()
  @Min(1)
  page = 1;

  @Field(() => Int, { nullable: true, defaultValue: 10 })
  @IsOptional()
  @Min(1)
  @Max(250)
  limit = 10;

  @Field(() => String, { nullable: true })
  @IsOptional()
  search?: string;

  @Field(() => String, { nullable: true, defaultValue: 'updatedAt' })
  @IsOptional()
  sortBy = 'updatedAt';

  @Field(() => Boolean, { nullable: true, defaultValue: true })
  @IsOptional()
  @IsBoolean()
  descending = true;

  @Field(() => Boolean, { nullable: true, defaultValue: false })
  @IsOptional()
  @IsBoolean()
  isDeleted = false;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsIn([...CMS_PAGE_STATUSES])
  status?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  parentId?: string;
}
