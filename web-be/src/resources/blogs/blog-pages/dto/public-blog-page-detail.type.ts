import { Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class PublicBlogPageDetail {
  @Field(() => ID)
  id: string;

  @Field()
  title: string;

  @Field()
  path: string;

  @Field()
  content: string;

  @Field(() => String, { nullable: true })
  seoTitle: string | null;

  @Field(() => String, { nullable: true })
  seoDescription: string | null;

  @Field(() => Date, { nullable: true })
  publishedAt: Date | null;

  @Field()
  updatedAt: Date;

  @Field(() => String, { nullable: true })
  imageUrl: string | null;

  @Field(() => String, { nullable: true })
  imageAlt: string | null;

  @Field(() => String, { nullable: true })
  thumbnailUrl: string | null;

  @Field(() => String, { nullable: true })
  landscape43Url: string | null;
}