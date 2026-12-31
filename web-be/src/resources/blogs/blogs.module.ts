import { Module } from '@nestjs/common';
import { BlogsSharedModule } from './shared/blogs-shared.module.js';
import { BlogPostsModule } from './blog-posts/blog-posts.module.js';
import { BlogPagesModule } from './blog-pages/blog-pages.module.js';
import { BlogCategoriesModule } from './blog-categories/blog-categories.module.js';
import { BlogTagsModule } from './blog-tags/blog-tags.module.js';
import { BlogPostCommentsModule } from './blog-post-comments/blog-post-comments.module.js';

@Module({
  imports: [
    BlogsSharedModule,
    BlogPostsModule,
    BlogPagesModule,
    BlogCategoriesModule,
    BlogTagsModule,
    BlogPostCommentsModule,
  ],
  exports: [
    BlogPostsModule,
    BlogPagesModule,
    BlogCategoriesModule,
    BlogTagsModule,
    BlogPostCommentsModule,
  ],
})
export class BlogsModule {}
