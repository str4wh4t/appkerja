import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class BlogPostImagesGenerateResult {
  @Field(() => Int)
  queuedCount: number;

  @Field(() => Int)
  skippedCount: number;
}
