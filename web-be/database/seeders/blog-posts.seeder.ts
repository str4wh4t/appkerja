import dataSource from '../data-source.js';
import { BlogPost } from '../../src/resources/blogs/blog-posts/entities/blog-post.entity.js';
import { BlogCategory } from '../../src/resources/blogs/blog-categories/entities/blog-category.entity.js';
import { BlogTag } from '../../src/resources/blogs/blog-tags/entities/blog-tag.entity.js';
import { Tenant } from '../../src/resources/tenants/entities/tenant.entity.js';
import { User } from '../../src/resources/users/entities/user.entity.js';
import { UserTenant } from '../../src/resources/tenants/entities/user-tenant.entity.js';

const ARTICLES = [
  {
    title: 'Getting started with Astro Rocket', slug: 'getting-started-with-astro-rocket', category: 'articles', tags: ['tutorial', 'programming'],
    excerpt: 'A short walkthrough for installing Astro Rocket, running it on a local machine, and putting the finished site online.',
    content: 'Astro Rocket is a ready-made site for a designer or developer. You replace the name and copy, then publish. This article follows the path from the GitHub repository to a live site.',
  },
  {
    title: 'A practical guide to planning your work week', slug: 'planning-your-work-week', category: 'guides', tags: ['productivity', 'career'],
    excerpt: 'Plan a focused work week with clear priorities, realistic time blocks, and room for unexpected tasks.',
    content: 'A good weekly plan starts with a short review. Choose a few outcomes that matter, block time for focused work, and leave space for changes. At the end of the week, note what helped and what should change next time.',
  },
  {
    title: 'Small habits for better code reviews', slug: 'small-habits-for-better-code-reviews', category: 'engineering', tags: ['programming', 'career'],
    excerpt: 'Make code reviews easier to follow by keeping changes focused, explaining trade-offs, and giving specific feedback.',
    content: 'Keep each change focused on one purpose and describe the reason behind it. Review behavior as well as implementation, ask questions when context is missing, and suggest concrete improvements. A respectful review helps the whole team learn.',
  },
];

const toTipTapContent = (text: string) => JSON.stringify({
  type: 'doc',
  content: text.split(/\n\n+/).map((value) => ({ type: 'paragraph', content: [{ type: 'text', text: value }] })),
});

export async function seedBlogPosts(): Promise<void> {
  if (process.env.RUN_BLOG_SEEDERS !== 'true') {
    console.log('⏭️  Skipping sample blog posts (RUN_BLOG_SEEDERS is not true)');
    return;
  }
  const shouldClose = !dataSource.isInitialized;
  if (shouldClose) await dataSource.initialize();
  try {
    const tenant = await dataSource.getRepository(Tenant).findOneBy({ code: process.env.DEFAULT_TENANT_CODE || 'default' });
    if (!tenant) throw new Error('Default tenant is required before seeding blog posts.');
    const author = await dataSource.getRepository(User).findOne({
      where: { username: process.env.SUPERADMIN_USERNAME || 'superadmin' },
    });
    const membership = author
      ? await dataSource.getRepository(UserTenant).findOneBy({ userId: author.id, tenantId: tenant.id })
      : null;
    if (!author || !membership) throw new Error('A seeded user with membership in the default tenant is required before seeding blog posts.');

    const categories = dataSource.getRepository(BlogCategory);
    const categoryBySlug = new Map<string, BlogCategory>();
    for (const slug of ['articles', 'guides', 'engineering']) {
      const category = await categories.findOneBy({ tenantId: tenant.id, slug });
      if (!category) throw new Error(`Run the blog-categories seeder first; category '${slug}' is missing.`);
      categoryBySlug.set(category.slug, category);
    }

    const tagRepo = dataSource.getRepository(BlogTag);
    const tagBySlug = new Map<string, BlogTag>();
    for (const item of [{ name: 'Tutorial', slug: 'tutorial' }, { name: 'Programming', slug: 'programming' }, { name: 'Productivity', slug: 'productivity' }, { name: 'Career', slug: 'career' }]) {
      const tag = await tagRepo.findOneBy({ tenantId: tenant.id, slug: item.slug });
      if (tag) tagBySlug.set(tag.slug, tag);
    }
    const missingTagSlugs = [...new Set(ARTICLES.flatMap((article) => article.tags))]
      .filter((slug) => !tagBySlug.has(slug));
    if (missingTagSlugs.length > 0) {
      throw new Error(`Run the blog-tags seeder first; tags are missing: ${missingTagSlugs.join(', ')}.`);
    }

    const blogRepo = dataSource.getRepository(BlogPost);
    for (const article of ARTICLES) {
      const category = categoryBySlug.get(article.category);
      if (!category) throw new Error(`Blog post category '${article.category}' was not seeded.`);
      const tags = article.tags.map((slug) => tagBySlug.get(slug)!);
      const existing = await blogRepo.findOne({ where: { tenantId: tenant.id, slug: article.slug }, withDeleted: true });
      const blog = existing || blogRepo.create({ tenantId: tenant.id, slug: article.slug });
      if (existing?.deletedAt) await blogRepo.restore(existing.id);
      Object.assign(blog, {
        authorUserId: author.id,
        title: article.title,
        excerpt: article.excerpt,
        content: toTipTapContent(article.content),
        blogCategoryId: category.id,
        status: 'published',
        featured: article.slug === 'getting-started-with-astro-rocket',
        publishedAt: new Date('2026-12-22T12:00:00.000Z'),
        imageUrl: null,
        thumbnailUrl: null,
        seoImageUrl: null,
        youtubeUrl: null,
        squareUrl: null,
        portraitUrl: null,
        storyUrl: null,
        imageGenerateStatus: 'idle',
        imageGenerateError: null,
        imageGeneratedAt: null,
      });
      const saved = await blogRepo.save(blog);
      await dataSource.query(
        `DELETE FROM "public"."blog_post_tags" WHERE "blogPostId" = $1`,
        [saved.id],
      );
      for (const tag of tags) {
        await dataSource.query(
          `INSERT INTO "public"."blog_post_tags" ("blogPostId", "blogTagId") VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [saved.id, tag.id],
        );
      }
    }
  } finally {
    if (shouldClose) await dataSource.destroy();
  }
}
