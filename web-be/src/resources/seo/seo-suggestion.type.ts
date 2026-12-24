import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class SeoSuggestionType {
  @Field()
  seoTitle: string;

  @Field()
  seoDescription: string;
}
