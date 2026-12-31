import { Field, ObjectType } from '@nestjs/graphql';
import { TenantFaviconRendition } from './tenant-favicon-rendition.type.js';
import { TenantLogoHorizontalRendition } from './tenant-logo-horizontal-rendition.type.js';
import { PublicTenantSocialProfile } from './public-tenant-social-profile.type.js';

@ObjectType()
export class PublicTenantBranding {
  @Field()
  tenantCode: string;

  @Field()
  siteName: string;

  @Field(() => String, { nullable: true })
  siteDescription: string | null;

  @Field(() => String, { nullable: true })
  logoUrl: string | null;

  @Field(() => [TenantFaviconRendition])
  faviconRenditions: TenantFaviconRendition[];

  @Field(() => String, { nullable: true })
  logoHorizontalUrl: string | null;

  @Field(() => [TenantLogoHorizontalRendition])
  logoHorizontalRenditions: TenantLogoHorizontalRendition[];

  @Field(() => [PublicTenantSocialProfile])
  socialProfiles: PublicTenantSocialProfile[];

  @Field(() => String, { nullable: true })
  publicContactPhone: string | null;

  @Field(() => String, { nullable: true })
  publicContactEmail: string | null;

  @Field(() => String, { nullable: true })
  publicContactAddress: string | null;
}
