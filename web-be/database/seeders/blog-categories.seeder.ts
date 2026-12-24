import dataSource from '../data-source.js';
import { BlogCategory } from '../../src/resources/blogs/entities/blog-category.entity.js';
import { Tenant } from '../../src/resources/tenants/entities/tenant.entity.js';

export async function seedBlogCategories(): Promise<void> {
  const shouldClose = !dataSource.isInitialized;
  if (shouldClose) await dataSource.initialize();
  try {
    const tenant = await dataSource.getRepository(Tenant).findOneBy({ code: process.env.DEFAULT_TENANT_CODE || 'default' });
    if (!tenant) throw new Error('Default tenant is required before seeding Articles.');
    const categories = dataSource.getRepository(BlogCategory);
    const item = { name: 'Articles', slug: 'articles', parentId: null, isDefault: true, description: null };
    const existing = await categories.findOne({ where: { tenantId: tenant.id, slug: item.slug } });
    if (existing && (!existing.isDefault || existing.name !== item.name || existing.parentId)) {
      throw new Error('The articles slug is reserved for the default category.');
    }
    if (existing) await categories.update(existing.id, item);
    else await categories.save(categories.create({ tenantId: tenant.id, ...item }));
  } finally {
    if (shouldClose) await dataSource.destroy();
  }
}
