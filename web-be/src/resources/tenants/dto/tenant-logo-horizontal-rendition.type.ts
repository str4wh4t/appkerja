import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class TenantLogoHorizontalRendition {
  @Field(() => Int)
  width: number;

  @Field(() => Int)
  height: number;

  @Field()
  url: string;
}
