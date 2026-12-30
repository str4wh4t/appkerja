import { Field, ID, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class PublicBlogPageNavItem {
  @Field(() => ID)
  id: string;

  @Field()
  title: string;

  @Field()
  path: string;

  @Field(() => Int)
  navigationOrder: number;
}