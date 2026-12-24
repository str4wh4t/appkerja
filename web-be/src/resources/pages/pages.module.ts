import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CmsPage } from './entities/cms-page.entity.js';
import { User } from '../users/entities/user.entity.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { StorageModule } from '../../storage/storage.module.js';
import { BlogsAccessService } from '../blogs/blogs-access.service.js';
import { PagesService } from './pages.service.js';
import { PagesQuery } from './resolvers/pages.query.js';
import { PageImagesQuery } from './resolvers/pages.query.js';
import { PagesMutation } from './resolvers/pages.mutation.js';
import { CmsPageImage } from './entities/cms-page-image.entity.js';
import { PageImagesService } from './page-images.service.js';
import { PageImageGenerateService } from './page-image-generate.service.js';
import { PageImageGenerateProcessor } from './jobs/page-image-generate.processor.js';
import { JobQueueModule } from '../../jobs/job-queue.module.js';
import { OpenRouterSeoService } from '../seo/openrouter-seo.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([CmsPage, CmsPageImage, User, Tenant]), StorageModule, JobQueueModule],
  providers: [BlogsAccessService, PageImagesService, PageImageGenerateService, PageImageGenerateProcessor, OpenRouterSeoService, PagesService, PagesQuery, PageImagesQuery, PagesMutation],
})
export class PagesModule {}
