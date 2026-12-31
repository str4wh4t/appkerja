export const NOTIFICATION_TYPE_CONTACT_RECEIVED = 'contact.received';
export const NOTIFICATION_SOURCE_CONTACT_SUBMISSION = 'contact_submission';
export const NOTIFICATION_TYPE_COMMENT_RECEIVED = 'blog_post_comment.received';
export const NOTIFICATION_SOURCE_BLOG_POST_COMMENT = 'blog_post_comment';
export const NOTIFICATION_SOURCE_MESSAGE = 'message';

export const NOTIFICATION_PERMISSION_BY_SOURCE: Record<string, string> = {
  [NOTIFICATION_SOURCE_CONTACT_SUBMISSION]: 'contact_submissions.read',
  [NOTIFICATION_SOURCE_BLOG_POST_COMMENT]: 'blog_post_comments.read',
};
