import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class BlogImagesGenerateResult {
  @Field(() => Int)
  queuedCount: number;

  @Field(() => Int)
  skippedCount: number;
}
