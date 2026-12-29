import dataSource from '../data-source.js';
import { Tenant } from '../../src/resources/tenants/entities/tenant.entity.js';

const defaultTenant = {
  code: process.env.DEFAULT_TENANT_CODE || 'default',
  name: process.env.DEFAULT_TENANT_NAME || 'Default Tenant',
  address: process.env.DEFAULT_TENANT_ADDRESS || null,
  description: process.env.DEFAULT_TENANT_DESCRIPTION || null,
  siteName: process.env.DEFAULT_TENANT_SITE_NAME || 'Grimorio',
  siteDescription:
    process.env.DEFAULT_TENANT_SITE_DESCRIPTION ||
    'Explore practical guides, notes, and stories from Grimorio.',
  siteInstagramHandle: process.env.DEFAULT_TENANT_INSTAGRAM_HANDLE || '@grimorio',
  siteXHandle: process.env.DEFAULT_TENANT_X_HANDLE || '@grimorio',
  siteFacebookHandle: process.env.DEFAULT_TENANT_FACEBOOK_HANDLE || 'grimorio',
  siteYouTubeHandle: process.env.DEFAULT_TENANT_YOUTUBE_HANDLE || '@grimorio',
  siteTikTokHandle: process.env.DEFAULT_TENANT_TIKTOK_HANDLE || '@grimorio',
};

export async function seedTenants(): Promise<void> {
  let shouldCloseConnection = false;
  try {
    if (!dataSource.isInitialized) {
      await dataSource.initialize();
      shouldCloseConnection = true;
      console.log('✓ Database connection initialized');
    }

    const tenantRepository = dataSource.getRepository(Tenant);
    const existing = await tenantRepository.findOne({
      where: { code: defaultTenant.code },
    });

    if (existing) {
      existing.name = defaultTenant.name;
      existing.address = defaultTenant.address;
      existing.description = defaultTenant.description;
      existing.siteName ||= defaultTenant.siteName;
      existing.siteDescription ||= defaultTenant.siteDescription;
      existing.siteInstagramHandle ||= defaultTenant.siteInstagramHandle;
      existing.siteXHandle ||= defaultTenant.siteXHandle;
      existing.siteFacebookHandle ||= defaultTenant.siteFacebookHandle;
      existing.siteYouTubeHandle ||= defaultTenant.siteYouTubeHandle;
      existing.siteTikTokHandle ||= defaultTenant.siteTikTokHandle;
      await tenantRepository.save(existing);
      console.log(`✓ Updated tenant: ${defaultTenant.code}`);
    } else {
      const tenant = tenantRepository.create(defaultTenant);
      await tenantRepository.save(tenant);
      console.log(`✓ Inserted tenant: ${defaultTenant.code}`);
    }
  } finally {
    if (shouldCloseConnection && dataSource.isInitialized) {
      await dataSource.destroy();
      console.log('✓ Database connection closed');
    }
  }
}
