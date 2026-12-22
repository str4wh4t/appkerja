import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class MessageParty {
  @Field(() => ID)
  id: string;

  @Field()
  username: string;

  @Field(() => String, { nullable: true })
  firstName: string | null;

  @Field(() => String, { nullable: true })
  lastName: string | null;

  @Field(() => String, { nullable: true })
  fullname: string | null;

  @Field(() => String, { nullable: true })
  avatarUrl: string | null;
}
