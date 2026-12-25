import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Blog,
  BlogCategory,
  BlogImage,
  BlogPostTag,
  BlogTag,
} from './entities/index.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { User } from '../users/entities/user.entity.js';
import { StorageModule } from '../../storage/storage.module.js';
import { JobQueueModule } from '../../jobs/job-queue.module.js';
import { BlogsAccessService } from './blogs-access.service.js';
import { BlogsService } from './blogs.service.js';
import { BlogImagesService } from './blog-images.service.js';
import { BlogImageGenerateService } from './blog-image-generate.service.js';
import { BlogImageGenerateProcessor } from './jobs/blog-image-generate.processor.js';
import { BlogCategoriesService } from './blog-categories.service.js';
import { BlogTagsService } from './blog-tags.service.js';
import { OpenRouterSeoService } from '../seo/openrouter-seo.service.js';
import {
  BlogsQuery,
  PublicBlogSummaryQuery,
  BlogImagesQuery,
  BlogsMutation,
  BlogCategoriesQuery,
  BlogCategoriesMutation,
  BlogTagsQuery,
  BlogTagsMutation,
} from './resolvers/index.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Blog,
      BlogCategory,
      BlogTag,
      BlogPostTag,
      BlogImage,
      Tenant,
      User,
    ]),
    StorageModule,
    JobQueueModule,
  ],
  providers: [
    BlogsAccessService,
    BlogsService,
    BlogImagesService,
    BlogImageGenerateService,
    BlogImageGenerateProcessor,
    BlogCategoriesService,
    BlogTagsService,
    OpenRouterSeoService,
    BlogsQuery,
    PublicBlogSummaryQuery,
    BlogImagesQuery,
    BlogsMutation,
    BlogCategoriesQuery,
    BlogCategoriesMutation,
    BlogTagsQuery,
    BlogTagsMutation,
  ],
  exports: [TypeOrmModule, BlogsService],
})
export class BlogsModule {}
