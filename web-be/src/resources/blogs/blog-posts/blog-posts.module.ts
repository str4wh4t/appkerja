import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BlogPost, BlogPostImage, BlogPostTag } from './entities/index.js';
import { BlogCategory } from '../blog-categories/entities/blog-category.entity.js';
import { BlogTag } from '../blog-tags/entities/blog-tag.entity.js';
import { Tenant } from '../../tenants/entities/tenant.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { StorageModule } from '../../../storage/storage.module.js';
import { JobQueueModule } from '../../../jobs/job-queue.module.js';
import { BlogsSharedModule } from '../shared/blogs-shared.module.js';
import { BlogCategoriesModule } from '../blog-categories/blog-categories.module.js';
import { BlogTagsModule } from '../blog-tags/blog-tags.module.js';
import { BlogPostsService } from './blog-posts.service.js';
import { BlogPostImagesService } from './blog-post-images.service.js';
import { BlogPostImageGenerateService } from './blog-post-image-generate.service.js';
import { BlogPostImageGenerateProcessor } from './jobs/blog-post-image-generate.processor.js';
import { OpenRouterSeoService } from '../../seo/openrouter-seo.service.js';
import {
  BlogPostsQuery,
  PublicBlogPostSummaryQuery,
  BlogPostImagesQuery,
  BlogPostsMutation,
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
    BlogsSharedModule,
    BlogCategoriesModule,
    BlogTagsModule,
  ],
  providers: [
    BlogPostsService,
    BlogPostImagesService,
    BlogPostImageGenerateService,
    BlogPostImageGenerateProcessor,
    OpenRouterSeoService,
    BlogPostsQuery,
    PublicBlogPostSummaryQuery,
    BlogPostImagesQuery,
    BlogPostsMutation,
  ],
  exports: [TypeOrmModule, BlogPostsService],
})
export class BlogPostsModule {}
