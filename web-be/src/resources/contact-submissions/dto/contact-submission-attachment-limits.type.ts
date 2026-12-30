import { Field, Float, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class ContactSubmissionAttachmentLimits {
  @Field(() => Int)
  maxCount: number;

  @Field(() => Float)
  maxBytes: number;
}