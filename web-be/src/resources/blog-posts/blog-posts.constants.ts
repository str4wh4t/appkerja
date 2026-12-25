export const BLOG_STATUSES = [
  'draft',
  'scheduled',
  'published',
  'archived',
] as const;

export type BlogStatus = (typeof BLOG_STATUSES)[number];

export const BLOG_PUBLISH_STATUSES: BlogStatus[] = [
  'scheduled',
  'published',
  'archived',
];

export const BLOG_TITLE_MAX = 200;
export const BLOG_SLUG_MAX = 180;
export const BLOG_EXCERPT_MAX = 500;
export const BLOG_CONTENT_MAX = 100000;
export const BLOG_SEO_TITLE_MAX = 200;
export const BLOG_SEO_DESCRIPTION_MAX = 300;
export const BLOG_IMAGE_WIDTH = 3840;
export const BLOG_IMAGE_HEIGHT = 2160;
export const BLOG_THUMBNAIL_WIDTH = 600;
export const BLOG_THUMBNAIL_HEIGHT = 315;
export const BLOG_YOUTUBE_WIDTH = 1280;
export const BLOG_YOUTUBE_HEIGHT = 720;
export const BLOG_LINK_WIDTH = 1200;
export const BLOG_LINK_HEIGHT = 630;
export const BLOG_SQUARE_WIDTH = 1080;
export const BLOG_SQUARE_HEIGHT = 1080;
export const BLOG_PORTRAIT_WIDTH = 1080;
export const BLOG_PORTRAIT_HEIGHT = 1350;
export const BLOG_STORY_WIDTH = 1080;
export const BLOG_STORY_HEIGHT = 1920;

export const BLOG_IMAGE_GENERATE_STATUSES = [
  'idle',
  'queued',
  'running',
  'completed',
  'failed',
] as const;

export type BlogPostImageGenerateStatus =
  (typeof BLOG_IMAGE_GENERATE_STATUSES)[number];

export const BLOG_POST_IMAGE_GENERATE_QUEUE = 'blog-post-image-generate';
export const BLOG_POST_IMAGE_GENERATE_CONCURRENCY = 2;
export const BLOG_POST_IMAGE_GENERATE_BATCH_MAX = 250;

export const BLOG_IMAGE_KINDS = [
  'thumbnail',
  'seo',
  'youtube',
  'square',
  'portrait',
  'story',
] as const;

export type BlogPostImageKind = (typeof BLOG_IMAGE_KINDS)[number];

export const BLOG_DERIVED_IMAGE_KINDS: BlogPostImageKind[] = [
  'thumbnail',
  'seo',
  'youtube',
  'square',
  'portrait',
  'story',
];

export const BLOG_IMAGE_KIND_SIZE: Record<
  BlogPostImageKind,
  { width: number; height: number }
> = {
  thumbnail: { width: BLOG_THUMBNAIL_WIDTH, height: BLOG_THUMBNAIL_HEIGHT },
  seo: { width: BLOG_LINK_WIDTH, height: BLOG_LINK_HEIGHT },
  youtube: { width: BLOG_YOUTUBE_WIDTH, height: BLOG_YOUTUBE_HEIGHT },
  square: { width: BLOG_SQUARE_WIDTH, height: BLOG_SQUARE_HEIGHT },
  portrait: { width: BLOG_PORTRAIT_WIDTH, height: BLOG_PORTRAIT_HEIGHT },
  story: { width: BLOG_STORY_WIDTH, height: BLOG_STORY_HEIGHT },
};
export const BLOG_CATEGORY_NAME_MAX = 100;
export const BLOG_CATEGORY_SLUG_MAX = 120;
export const BLOG_TAG_NAME_MAX = 80;
export const BLOG_TAG_SLUG_MAX = 100;

export const BLOG_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugifyBlogValue(value: string, maxLength: number): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}
