import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class PageImagesGenerateResult {
  @Field(() => Int)
  queuedCount: number;

  @Field(() => Int)
  skippedCount: number;
}
