import { Field, Int, ObjectType } from '@nestjs/graphql';
import { LogEntryType } from './log-entry.type.js';

@ObjectType()
export class LogsPaginationResponse {
  @Field(() => String)
  filename!: string;

  @Field(() => [LogEntryType])
  data!: LogEntryType[];

  @Field(() => Int)
  total!: number;

  @Field(() => Int)
  page!: number;

  @Field(() => Int)
  limit!: number;

  @Field(() => Int)
  totalPages!: number;

  @Field(() => Boolean)
  hasNextPage!: boolean;

  @Field(() => Boolean)
  hasPreviousPage!: boolean;
}
