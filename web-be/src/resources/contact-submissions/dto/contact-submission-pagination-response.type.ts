import { Field, Int, ObjectType } from '@nestjs/graphql';
import { ContactSubmission } from '../entities/contact-submission.entity.js';

@ObjectType()
export class ContactSubmissionPaginationResponse {
  @Field(() => [ContactSubmission])
  data: ContactSubmission[];

  @Field(() => Int)
  total: number;

  @Field(() => Int)
  page: number;

  @Field(() => Int)
  limit: number;

  @Field(() => Int)
  totalPages: number;

  @Field()
  hasNextPage: boolean;

  @Field()
  hasPreviousPage: boolean;
}