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
export const BLOG_LANDSCAPE_43_WIDTH = 1200;
export const BLOG_LANDSCAPE_43_HEIGHT = 900;

export const BLOG_IMAGE_KINDS = [
  'thumbnail',
  'seo',
  'youtube',
  'square',
  'portrait',
  'story',
  'landscape43',
] as const;

export type BlogImageKind = (typeof BLOG_IMAGE_KINDS)[number];

export const BLOG_DERIVED_IMAGE_KINDS: BlogImageKind[] = [
  'thumbnail',
  'seo',
  'youtube',
  'square',
  'portrait',
  'story',
  'landscape43',
];

export const BLOG_IMAGE_KIND_SIZE: Record<
  BlogImageKind,
  { width: number; height: number }
> = {
  thumbnail: { width: BLOG_THUMBNAIL_WIDTH, height: BLOG_THUMBNAIL_HEIGHT },
  seo: { width: BLOG_LINK_WIDTH, height: BLOG_LINK_HEIGHT },
  youtube: { width: BLOG_YOUTUBE_WIDTH, height: BLOG_YOUTUBE_HEIGHT },
  square: { width: BLOG_SQUARE_WIDTH, height: BLOG_SQUARE_HEIGHT },
  portrait: { width: BLOG_PORTRAIT_WIDTH, height: BLOG_PORTRAIT_HEIGHT },
  story: { width: BLOG_STORY_WIDTH, height: BLOG_STORY_HEIGHT },
  landscape43: { width: BLOG_LANDSCAPE_43_WIDTH, height: BLOG_LANDSCAPE_43_HEIGHT },
};
