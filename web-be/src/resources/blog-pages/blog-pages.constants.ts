export const BLOG_PAGE_STATUSES = ['draft', 'scheduled', 'published', 'archived'] as const;
export type BlogPageStatus = (typeof BLOG_PAGE_STATUSES)[number];

export const BLOG_PAGE_IMAGE_GENERATE_QUEUE = 'blog-page-image-generate';
export const BLOG_PAGE_IMAGE_GENERATE_CONCURRENCY = 2;
export const BLOG_PAGE_IMAGE_GENERATE_BATCH_MAX = 250;
export const BLOG_PAGE_IMAGE_GENERATE_STATUSES = ['idle', 'queued', 'running', 'completed', 'failed'] as const;
export type BlogPageImageGenerateStatus = (typeof BLOG_PAGE_IMAGE_GENERATE_STATUSES)[number];

export const BLOG_PAGE_TITLE_MAX = 200;
export const BLOG_PAGE_SLUG_MAX = 180;
export const BLOG_PAGE_SEO_TITLE_MAX = 200;
export const BLOG_PAGE_SEO_DESCRIPTION_MAX = 300;
export const BLOG_PAGE_CONTENT_MAX = 100000;
export const BLOG_PAGE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugifyBlogPage(value: string): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, BLOG_PAGE_SLUG_MAX)
    .replace(/-+$/g, '');
}
