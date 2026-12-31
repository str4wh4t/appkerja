export const BLOG_POST_COMMENT_NAME_MAX = 200;
export const BLOG_POST_COMMENT_EMAIL_MAX = 255;
export const BLOG_POST_COMMENT_BODY_MAX = 2000;
export const BLOG_POST_COMMENT_HONEYPOT_MAX = 200;
export const BLOG_POST_COMMENT_IP_MAX = 45;
export const BLOG_POST_COMMENT_STATUSES = ['pending', 'approved'] as const;
export type BlogPostCommentStatus = (typeof BLOG_POST_COMMENT_STATUSES)[number];
export const BLOG_POST_COMMENT_DEFAULT_MAX_DEPTH = 3;
export const BLOG_POST_COMMENTS_CREATE_MAX = 5;
export const BLOG_POST_COMMENTS_CREATE_WINDOW_MS = 60_000;
export const BLOG_POST_COMMENT_SORT_FIELDS = [
  'createdAt',
  'authorName',
  'status',
  'depth',
] as const;
