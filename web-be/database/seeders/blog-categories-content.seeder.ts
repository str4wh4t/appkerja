import dataSource from '../data-source.js';
import { BlogCategory } from '../../src/resources/blogs/blog-categories/entities/blog-category.entity.js';
import { Tenant } from '../../src/resources/tenants/entities/tenant.entity.js';

const CATEGORIES = [
  { name: 'Guides', slug: 'guides', description: 'Practical guides and walkthroughs.' },
  { name: 'Engineering', slug: 'engineering', description: 'Software engineering and development.' },
];

export async function seedBlogCategoriesContent(): Promise<void> {
  if (process.env.RUN_BLOG_SEEDERS !== 'true') {
    console.log('⏭️  Skipping sample blog categories (RUN_BLOG_SEEDERS is not true)');
    return;
  }
  const shouldClose = !dataSource.isInitialized;
  if (shouldClose) await dataSource.initialize();
  try {
    const tenant = await dataSource.getRepository(Tenant).findOneBy({ code: process.env.DEFAULT_TENANT_CODE || 'default' });
    if (!tenant) throw new Error('Default tenant is required before seeding blog categories.');
    const repo = dataSource.getRepository(BlogCategory);
    for (const item of CATEGORIES) {
      const existing = await repo.findOneBy({ tenantId: tenant.id, slug: item.slug });
      if (existing) await repo.update(existing.id, item);
      else await repo.save(repo.create({ tenantId: tenant.id, ...item, parentId: null, isDefault: false }));
    }
  } finally {
    if (shouldClose) await dataSource.destroy();
  }
}
