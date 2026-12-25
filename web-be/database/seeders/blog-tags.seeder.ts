import dataSource from '../data-source.js';
import { BlogTag } from '../../src/resources/blogs/blog-tags/entities/blog-tag.entity.js';
import { Tenant } from '../../src/resources/tenants/entities/tenant.entity.js';

const TAGS = [
  { name: 'Tutorial', slug: 'tutorial' },
  { name: 'Programming', slug: 'programming' },
  { name: 'Productivity', slug: 'productivity' },
  { name: 'Career', slug: 'career' },
];

export async function seedBlogTags(): Promise<void> {
  if (process.env.RUN_BLOG_SEEDERS !== 'true') {
    console.log('⏭️  Skipping sample blog tags (RUN_BLOG_SEEDERS is not true)');
    return;
  }
  const shouldClose = !dataSource.isInitialized;
  if (shouldClose) await dataSource.initialize();
  try {
    const tenant = await dataSource.getRepository(Tenant).findOneBy({ code: process.env.DEFAULT_TENANT_CODE || 'default' });
    if (!tenant) throw new Error('Default tenant is required before seeding blog tags.');
    const repo = dataSource.getRepository(BlogTag);
    for (const item of TAGS) {
      const existing = await repo.findOne({ where: { tenantId: tenant.id, slug: item.slug } });
      if (existing) {
        await repo.update(existing.id, { name: item.name });
      } else {
        await repo.save(repo.create({ tenantId: tenant.id, ...item }));
      }
    }
  } finally {
    if (shouldClose) await dataSource.destroy();
  }
}
