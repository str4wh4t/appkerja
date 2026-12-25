import dataSource from '../data-source.js';
import { BlogCategory } from '../../src/resources/blogs/blog-categories/entities/blog-category.entity.js';
import { Tenant } from '../../src/resources/tenants/entities/tenant.entity.js';

export async function seedBlogCategories(): Promise<void> {
  const shouldClose = !dataSource.isInitialized;
  if (shouldClose) await dataSource.initialize();
  try {
    const tenants = await dataSource.getRepository(Tenant).find({ order: { code: 'ASC' } });
    const categories = dataSource.getRepository(BlogCategory);
    const item = {
      name: 'Articles',
      slug: 'articles',
      parentId: null,
      isDefault: true,
      description: null,
    };

    for (const tenant of tenants) {
      const [existingBySlug, existingDefault] = await Promise.all([
        categories.findOne({ where: { tenantId: tenant.id, slug: item.slug } }),
        categories.findOne({ where: { tenantId: tenant.id, isDefault: true } }),
      ]);
      if (
        existingBySlug &&
        existingDefault &&
        existingBySlug.id !== existingDefault.id
      ) {
        throw new Error(
          `Tenant ${tenant.code} has conflicting Articles/default categories. Resolve the duplicate before seeding.`,
        );
      }

      const existing = existingDefault ?? existingBySlug;
      if (existing) {
        await categories.update(existing.id, item);
      } else {
        await categories.save(categories.create({ tenantId: tenant.id, ...item }));
      }
    }
  } finally {
    if (shouldClose) await dataSource.destroy();
  }
}
