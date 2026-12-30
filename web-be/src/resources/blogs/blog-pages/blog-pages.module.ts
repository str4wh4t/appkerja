import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BlogPage } from './entities/blog-page.entity.js';
import { BlogPageImage } from './entities/blog-page-image.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { Tenant } from '../../tenants/entities/tenant.entity.js';
import { StorageModule } from '../../../storage/storage.module.js';
import { JobQueueModule } from '../../../jobs/job-queue.module.js';
import { BlogsSharedModule } from '../shared/blogs-shared.module.js';
import { BlogPagesService } from './blog-pages.service.js';
import {
  BlogPagesQuery,
  BlogPageImagesQuery,
  PublicBlogPageDetailQuery,
} from './resolvers/blog-pages.query.js';
import { BlogPagesMutation } from './resolvers/blog-pages.mutation.js';
import { BlogPageImagesService } from './blog-page-images.service.js';
import { BlogPageImageGenerateService } from './blog-page-image-generate.service.js';
import { BlogPageImageGenerateProcessor } from './jobs/blog-page-image-generate.processor.js';
import { OpenRouterSeoService } from '../../seo/openrouter-seo.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([BlogPage, BlogPageImage, User, Tenant]),
    StorageModule,
    JobQueueModule,
    BlogsSharedModule,
  ],
  providers: [
    BlogPageImagesService,
    BlogPageImageGenerateService,
    BlogPageImageGenerateProcessor,
    OpenRouterSeoService,
    BlogPagesService,
    BlogPagesQuery,
    PublicBlogPageDetailQuery,
    BlogPageImagesQuery,
    BlogPagesMutation,
  ],
  exports: [BlogPagesService],
})
export class BlogPagesModule {}
