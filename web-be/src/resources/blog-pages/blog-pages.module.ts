import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BlogPage } from './entities/blog-page.entity.js';
import { User } from '../users/entities/user.entity.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { StorageModule } from '../../storage/storage.module.js';
import { BlogPostsAccessService } from '../blog-posts/blog-posts-access.service.js';
import { BlogPagesService } from './blog-pages.service.js';
import { BlogPagesQuery } from './resolvers/blog-pages.query.js';
import { BlogPageImagesQuery } from './resolvers/blog-pages.query.js';
import { BlogPagesMutation } from './resolvers/blog-pages.mutation.js';
import { BlogPageImage } from './entities/blog-page-image.entity.js';
import { BlogPageImagesService } from './blog-page-images.service.js';
import { BlogPageImageGenerateService } from './blog-page-image-generate.service.js';
import { BlogPageImageGenerateProcessor } from './jobs/blog-page-image-generate.processor.js';
import { JobQueueModule } from '../../jobs/job-queue.module.js';
import { OpenRouterSeoService } from '../seo/openrouter-seo.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([BlogPage, BlogPageImage, User, Tenant]), StorageModule, JobQueueModule],
  providers: [BlogPostsAccessService, BlogPageImagesService, BlogPageImageGenerateService, BlogPageImageGenerateProcessor, OpenRouterSeoService, BlogPagesService, BlogPagesQuery, BlogPageImagesQuery, BlogPagesMutation],
})
export class BlogPagesModule {}
