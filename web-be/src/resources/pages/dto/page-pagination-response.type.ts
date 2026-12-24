import { Field, Int, ObjectType } from '@nestjs/graphql';
import { CmsPage } from '../entities/cms-page.entity.js';

@ObjectType()
export class PagePaginationResponse {
  @Field(() => [CmsPage]) data: CmsPage[];
  @Field(() => Int) total: number;
  @Field(() => Int) page: number;
  @Field(() => Int) limit: number;
  @Field(() => Int) totalPages: number;
  @Field() hasNextPage: boolean;
  @Field() hasPreviousPage: boolean;
}
