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
    const existing = await categories.findOne({ where: { tenantId: tenant.id, slug: 'articles' }, withDeleted: true });
    if (existing) {
      if (!existing.isDefault || existing.name !== 'Articles' || existing.deletedAt || existing.parentId) {
        throw new Error('The articles slug is reserved for the default category.');
      }
      return;
    }
    await categories.save(categories.create({ tenantId: tenant.id, name: 'Articles', slug: 'articles', parentId: null, isDefault: true }));
  } finally {
    if (shouldClose) await dataSource.destroy();
  }
}
