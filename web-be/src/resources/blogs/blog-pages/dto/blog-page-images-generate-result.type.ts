import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class BlogPageImagesGenerateResult {
  @Field(() => Int)
  queuedCount: number;

  @Field(() => Int)
  skippedCount: number;
}
