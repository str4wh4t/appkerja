import { ConfigService } from '@nestjs/config';
import { BLOG_POST_COMMENT_DEFAULT_MAX_DEPTH } from './blog-post-comments.constants.js';

export function readBlogPostCommentMaxDepth(
  configService?: ConfigService,
): number {
  const raw = configService
    ? configService.get<string>('BLOG_POST_COMMENT_MAX_DEPTH')
    : process.env.BLOG_POST_COMMENT_MAX_DEPTH;
  const parsed = Number.parseInt(String(raw ?? ''), 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return BLOG_POST_COMMENT_DEFAULT_MAX_DEPTH;
  }
  return parsed;
}
