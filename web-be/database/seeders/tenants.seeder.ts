import dataSource from '../data-source.js';
import { Tenant } from '../../src/resources/tenants/entities/tenant.entity.js';

const defaultTenant = {
  code: process.env.DEFAULT_TENANT_CODE || 'default',
  name: 'Default Tenant',
  description:
    'Default tenant for the public site. It holds published posts, pages, author profiles, and contact details used by the website. The tenant code stays fixed, while the name and description can be edited in the admin form. This fills the 255 character limit.',
  siteName: 'Grimorio',
  siteDescription: 'Explore practical guides, notes, and stories from Grimorio.',
  siteInstagramHandle: '@grimorio',
  siteXHandle: '@grimorio',
  siteFacebookHandle: 'grimorio',
  siteYouTubeHandle: '@grimorio',
  siteTikTokHandle: '@grimorio',
};

export async function seedTenants(): Promise<void> {
  let shouldCloseConnection = false;
  try {
    if (!dataSource.isInitialized) {
      await dataSource.initialize();
      shouldCloseConnection = true;
      console.log('✓ Database connection initialized');
    }

    const description = defaultTenant.description.trim();
    if (description.length > 255) {
      throw new Error('Default tenant description must be at most 255 characters.');
    }
    defaultTenant.description = description;

    const tenantRepository = dataSource.getRepository(Tenant);
    const existing = await tenantRepository.findOne({
      where: { code: defaultTenant.code },
    });

    if (existing) {
      existing.name = defaultTenant.name;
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
