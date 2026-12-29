import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class TenantFaviconRendition {
  @Field(() => Int)
  size: number;

  @Field()
  url: string;
}
