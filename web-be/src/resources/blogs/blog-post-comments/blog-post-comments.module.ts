import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BlogPostComment } from './entities/blog-post-comment.entity.js';
import { BlogPost } from '../blog-posts/entities/blog-post.entity.js';
import { Tenant } from '../../tenants/entities/tenant.entity.js';
import { BlogsSharedModule } from '../shared/blogs-shared.module.js';
import { NotificationsModule } from '../../notifications/notifications.module.js';
import { BlogPostCommentsService } from './blog-post-comments.service.js';
import { BlogPostCommentsQuery } from './resolvers/blog-post-comments.query.js';
import { BlogPostCommentsMutation } from './resolvers/blog-post-comments.mutation.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([BlogPostComment, BlogPost, Tenant]),
    BlogsSharedModule,
    NotificationsModule,
  ],
  providers: [
    BlogPostCommentsService,
    BlogPostCommentsQuery,
    BlogPostCommentsMutation,
  ],
  exports: [BlogPostCommentsService],
})
export class BlogPostCommentsModule {}
