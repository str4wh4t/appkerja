import { describe, expect, it } from 'bun:test';
import { randomUUID } from 'node:crypto';
import dataSource from '../../../database/data-source.js';
import { BlogCategoriesService } from './blog-categories.service.js';
import { BlogTagsService } from './blog-tags.service.js';
import { BlogCategory } from './entities/blog-category.entity.js';
import { BlogTag } from './entities/blog-tag.entity.js';

const integration = process.env.RUN_BLOG_CATEGORY_DB_TEST === '1' ? it : it.skip;

describe('Blog categories and tags database integration', () => {
  integration('reassigns categories and removes tag links inside a rolled-back transaction', async () => {
    await dataSource.initialize();
    const runner = dataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      const [{ tenantId, authorId }] = await runner.query(`
        SELECT c."tenantId", u.id AS "authorId" FROM blog_categories c
        CROSS JOIN users u WHERE c."isDefault" = true LIMIT 1
      `);
      const access = { assertDefaultTenant: async () => tenantId };
      const categories = new BlogCategoriesService(runner.manager.getRepository(BlogCategory), access as any);
      const tags = new BlogTagsService(runner.manager.getRepository(BlogTag), access as any);
      const suffix = randomUUID().slice(0, 8);
      const parent = await categories.create({ name: `Test parent ${suffix}` }, tenantId);
      const child = await categories.create({ name: `Test child ${suffix}`, parentId: parent.id }, tenantId);
      const nested = await categories.create({ name: `Test nested ${suffix}`, parentId: child.id }, tenantId);
      await expect(categories.update(parent.id, { parentId: nested.id }, tenantId)).rejects.toThrow('own parent or descendant');
      const [blog] = await runner.query(
        `INSERT INTO blogs ("tenantId", "categoryId", "authorUserId", title, slug, content)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb) RETURNING id`,
        [tenantId, child.id, authorId, 'Test blog', `test-${suffix}`, JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Test' }] }] })],
      );
      const tag = await tags.create({ name: `Test tag ${suffix}` }, tenantId);
      await runner.query('INSERT INTO blog_post_tags ("blogId", "tagId") VALUES ($1, $2)', [blog.id, tag.id]);
      await tags.remove(tag.id, tenantId);
      expect(await runner.query('SELECT 1 FROM blog_post_tags WHERE "blogId" = $1', [blog.id])).toHaveLength(0);
      await categories.remove(child.id, tenantId);
      const [{ categoryId }] = await runner.query('SELECT "categoryId" FROM blogs WHERE id = $1', [blog.id]);
      expect(categoryId).toBe((await categories.requireDefault(tenantId)).id);
      expect((await categories.requireActive(nested.id, tenantId)).parentId).toBe(parent.id);
      await categories.remove(parent.id, tenantId);
      expect((await categories.requireActive(nested.id, tenantId)).parentId).toBe(categoryId);
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
      await dataSource.destroy();
    }
  });
});
