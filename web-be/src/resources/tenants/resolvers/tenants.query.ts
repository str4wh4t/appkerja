import { Resolver, Query, Args, ID, ArgsType, Field, ResolveField, Parent } from '@nestjs/graphql';
import { IsString, Length } from 'class-validator';
import { UseGuards } from '@nestjs/common';
import { Tenant } from '../entities/tenant.entity.js';
import { TenantsService } from '../tenants.service.js';
import { PermissionsGuard } from '../../auth/guards/index.js';
import { Permissions } from '../../auth/decorators/index.js';
import { Public } from '../../auth/decorators/public.decorator.js';
import { PublicTenantBranding } from '../dto/public-tenant-branding.type.js';
import { TenantFaviconRendition } from '../dto/tenant-favicon-rendition.type.js';
import { TenantLogoHorizontalRendition } from '../dto/tenant-logo-horizontal-rendition.type.js';
import { UploadService } from '../../../storage/upload.service.js';

@ArgsType()
class PublicTenantBrandingArgs {
  @Field()
  @IsString()
  @Length(1, 100)
  tenantCode: string;
}

@Resolver(() => Tenant)
export class TenantsQuery {
  constructor(private readonly tenantsService: TenantsService, private readonly uploadService: UploadService) {}

  @Query(() => PublicTenantBranding, { name: 'tenantsFindPublicBranding', nullable: true })
  @Public()
  findPublicBranding(
    @Args() args: PublicTenantBrandingArgs,
  ): Promise<PublicTenantBranding | null> {
    return this.tenantsService.findPublicBranding(args.tenantCode);
  }

  @Query(() => [Tenant], { name: 'tenantsFindAll' })
  @UseGuards(PermissionsGuard)
  @Permissions('tenants.read')
  async findAll(
    @Args('isDeleted', { type: () => Boolean, nullable: true, defaultValue: false })
    isDeleted?: boolean,
  ): Promise<Tenant[]> {
    return this.tenantsService.findAll(Boolean(isDeleted));
  }

  @Query(() => Tenant, { name: 'tenantsFindOne', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('tenants.read')
  async findOne(
    @Args('id', { type: () => ID, nullable: true }) id?: string,
    @Args('code', { type: () => String, nullable: true }) code?: string,
    @Args('isDeleted', { type: () => Boolean, nullable: true, defaultValue: false })
    isDeleted?: boolean,
  ): Promise<Tenant | null> {
    const includeDeleted = Boolean(isDeleted);
    if (id != null) {
      return this.tenantsService.findOne(id, includeDeleted);
    }
    if (code != null) {
      return this.tenantsService.findByCode(code, includeDeleted);
    }
    return null;
  }

  @ResolveField(() => String, { nullable: true })
  logoUrl(@Parent() row: Tenant | PublicTenantBranding): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.logoUrl);
  }

  @ResolveField(() => String, { nullable: true })
  logoHorizontalUrl(@Parent() row: Tenant): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.logoHorizontalUrl);
  }
}

@Resolver(() => TenantFaviconRendition)
export class TenantFaviconRenditionResolver {
  constructor(private readonly uploadService: UploadService) {}

  @ResolveField(() => String)
  async url(@Parent() row: TenantFaviconRendition): Promise<string> {
    return (await this.uploadService.resolveStoredUploadUrl(row.url)) ?? row.url;
  }
}

@Resolver(() => PublicTenantBranding)
export class PublicTenantBrandingResolver {
  constructor(private readonly uploadService: UploadService) {}

  @ResolveField(() => String, { nullable: true })
  logoUrl(@Parent() row: PublicTenantBranding): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.logoUrl);
  }

  @ResolveField(() => String, { nullable: true })
  logoHorizontalUrl(@Parent() row: PublicTenantBranding): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.logoHorizontalUrl);
  }
}

@Resolver(() => TenantLogoHorizontalRendition)
export class TenantLogoHorizontalRenditionResolver {
  constructor(private readonly uploadService: UploadService) {}

  @ResolveField(() => String)
  async url(@Parent() row: TenantLogoHorizontalRendition): Promise<string> {
    return (await this.uploadService.resolveStoredUploadUrl(row.url)) ?? row.url;
  }
}
