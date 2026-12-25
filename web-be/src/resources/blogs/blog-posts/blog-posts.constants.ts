export const BLOG_POST_STATUSES = [
  'draft',
  'scheduled',
  'published',
  'archived',
] as const;

export type BlogPostStatus = (typeof BLOG_POST_STATUSES)[number];

export const BLOG_POST_PUBLISH_STATUSES: BlogPostStatus[] = [
  'scheduled',
  'published',
  'archived',
];

export const BLOG_POST_TITLE_MAX = 200;
export const BLOG_POST_SLUG_MAX = 180;
export const BLOG_POST_EXCERPT_MAX = 500;
export const BLOG_POST_SEO_TITLE_MAX = 200;
export const BLOG_POST_SEO_DESCRIPTION_MAX = 300;

export const BLOG_POST_IMAGE_GENERATE_STATUSES = [
  'idle',
  'queued',
  'running',
  'completed',
  'failed',
] as const;

export type BlogPostImageGenerateStatus =
  (typeof BLOG_POST_IMAGE_GENERATE_STATUSES)[number];

export const BLOG_POST_IMAGE_GENERATE_QUEUE = 'blog-post-image-generate';
export const BLOG_POST_IMAGE_GENERATE_CONCURRENCY = 2;
export const BLOG_POST_IMAGE_GENERATE_BATCH_MAX = 250;
