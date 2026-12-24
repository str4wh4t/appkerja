export const CMS_PAGE_STATUSES = ['draft', 'scheduled', 'published', 'archived'] as const;
export type CmsPageStatus = (typeof CMS_PAGE_STATUSES)[number];

export const CMS_PAGE_IMAGE_GENERATE_QUEUE = 'page-image-generate';
export const CMS_PAGE_IMAGE_GENERATE_CONCURRENCY = 2;
export const CMS_PAGE_IMAGE_GENERATE_BATCH_MAX = 250;
export const CMS_PAGE_IMAGE_GENERATE_STATUSES = ['idle', 'queued', 'running', 'completed', 'failed'] as const;
export type CmsPageImageGenerateStatus = (typeof CMS_PAGE_IMAGE_GENERATE_STATUSES)[number];

export const CMS_PAGE_TITLE_MAX = 200;
export const CMS_PAGE_SLUG_MAX = 180;
export const CMS_PAGE_SEO_TITLE_MAX = 200;
export const CMS_PAGE_SEO_DESCRIPTION_MAX = 300;
export const CMS_PAGE_CONTENT_MAX = 100000;
export const CMS_PAGE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugifyCmsPage(value: string): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, CMS_PAGE_SLUG_MAX)
    .replace(/-+$/g, '');
}
