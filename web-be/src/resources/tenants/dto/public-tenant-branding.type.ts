import { Field, ObjectType } from '@nestjs/graphql';
import { TenantFaviconRendition } from './tenant-favicon-rendition.type.js';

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

  @Field(() => [String])
  socialLinks: string[];

}
