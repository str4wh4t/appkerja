import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class PublicAuthor {
  @Field()
  username: string;

  @Field(() => String, { nullable: true })
  displayName: string | null;

  @Field(() => String, { nullable: true })
  profileUrl: string | null;

  @Field(() => String, { nullable: true })
  bio: string | null;

  @Field(() => String, { nullable: true })
  instagramUrl: string | null;

  @Field(() => String, { nullable: true })
  xUrl: string | null;

  @Field(() => String, { nullable: true })
  facebookUrl: string | null;

  @Field(() => String, { nullable: true })
  youtubeUrl: string | null;

  @Field(() => String, { nullable: true })
  tiktokUrl: string | null;

  @Field(() => String, { nullable: true })
  avatarUrl: string | null;
}
