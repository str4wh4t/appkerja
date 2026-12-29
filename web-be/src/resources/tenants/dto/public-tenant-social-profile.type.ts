import { Field, ObjectType, registerEnumType } from '@nestjs/graphql';

export enum PublicSocialPlatform {
  Instagram = 'instagram',
  X = 'x',
  Facebook = 'facebook',
  YouTube = 'youtube',
  TikTok = 'tiktok',
}

registerEnumType(PublicSocialPlatform, { name: 'PublicSocialPlatform' });

@ObjectType()
export class PublicTenantSocialProfile {
  @Field(() => PublicSocialPlatform)
  platform: PublicSocialPlatform;

  @Field()
  url: string;
}
