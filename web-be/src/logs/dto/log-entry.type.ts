import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class LogEntryType {
  @Field(() => String)
  id!: string;

  @Field(() => String)
  timestamp!: string;

  @Field(() => String)
  level!: string;

  @Field(() => String, { nullable: true })
  context!: string | null;

  @Field(() => String)
  message!: string;

  @Field(() => String, { nullable: true })
  stack!: string | null;
}
