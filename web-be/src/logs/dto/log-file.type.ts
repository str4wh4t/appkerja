import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class LogFileType {
  @Field(() => String)
  filename!: string;

  @Field(() => String)
  kind!: string;

  @Field(() => String)
  date!: string;

  @Field(() => Int)
  sizeBytes!: number;

  @Field(() => Date)
  modifiedAt!: Date;
}
