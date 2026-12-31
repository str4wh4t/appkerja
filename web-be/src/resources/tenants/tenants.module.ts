import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Tenant } from './entities/tenant.entity.js';
import { BlogCategory } from '../blogs/blog-categories/entities/blog-category.entity.js';
import { TenantsService } from './tenants.service.js';
import { TenantsQuery, TenantsMutation, TenantFaviconRenditionResolver, TenantLogoHorizontalRenditionResolver, PublicTenantBrandingResolver } from './resolvers/index.js';
import { StorageModule } from '../../storage/storage.module.js';
import { JobQueueModule } from '../../jobs/job-queue.module.js';
import { TenantBrandLogoProcessor } from './tenant-brand-logo.processor.js';

@Module({
  imports: [TypeOrmModule.forFeature([Tenant, BlogCategory]), StorageModule, JobQueueModule],
  providers: [TenantsService, TenantsQuery, TenantsMutation, TenantFaviconRenditionResolver, TenantLogoHorizontalRenditionResolver, PublicTenantBrandingResolver, TenantBrandLogoProcessor],
  exports: [TypeOrmModule, TenantsService],
})
export class TenantsModule {}
