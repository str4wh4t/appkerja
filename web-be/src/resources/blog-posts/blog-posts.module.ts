import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  BlogPost,
  BlogCategory,
  BlogPostImage,
  BlogPostTag,
  BlogTag,
} from './entities/index.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { User } from '../users/entities/user.entity.js';
import { StorageModule } from '../../storage/storage.module.js';
import { JobQueueModule } from '../../jobs/job-queue.module.js';
import { BlogPostsAccessService } from './blog-posts-access.service.js';
import { BlogPostsService } from './blog-posts.service.js';
import { BlogPostImagesService } from './blog-post-images.service.js';
import { BlogPostImageGenerateService } from './blog-post-image-generate.service.js';
import { BlogPostImageGenerateProcessor } from './jobs/blog-post-image-generate.processor.js';
import { BlogCategoriesService } from './blog-categories.service.js';
import { BlogTagsService } from './blog-tags.service.js';
import { OpenRouterSeoService } from '../seo/openrouter-seo.service.js';
import {
  BlogPostsQuery,
  PublicBlogPostSummaryQuery,
  BlogPostImagesQuery,
  BlogPostsMutation,
  BlogCategoriesQuery,
  BlogCategoriesMutation,
  BlogTagsQuery,
  BlogTagsMutation,
} from './resolvers/index.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BlogPost,
      BlogCategory,
      BlogTag,
      BlogPostTag,
      BlogPostImage,
      Tenant,
      User,
    ]),
    StorageModule,
    JobQueueModule,
  ],
  providers: [
    BlogPostsAccessService,
    BlogPostsService,
    BlogPostImagesService,
    BlogPostImageGenerateService,
    BlogPostImageGenerateProcessor,
    BlogCategoriesService,
    BlogTagsService,
    OpenRouterSeoService,
    BlogPostsQuery,
    PublicBlogPostSummaryQuery,
    BlogPostImagesQuery,
    BlogPostsMutation,
    BlogCategoriesQuery,
    BlogCategoriesMutation,
    BlogTagsQuery,
    BlogTagsMutation,
  ],
  exports: [TypeOrmModule, BlogPostsService],
})
export class BlogPostsModule {}
