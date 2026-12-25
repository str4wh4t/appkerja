import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { BLOG_PAGE_IMAGE_GENERATE_CONCURRENCY, BLOG_PAGE_IMAGE_GENERATE_QUEUE } from '../blog-pages.constants.js';
import { BlogPageImageGenerateService, type BlogPageImageGenerateJobData } from '../blog-page-image-generate.service.js';

@Processor(BLOG_PAGE_IMAGE_GENERATE_QUEUE, { concurrency: BLOG_PAGE_IMAGE_GENERATE_CONCURRENCY })
export class BlogPageImageGenerateProcessor extends WorkerHost {
  private readonly logger = new Logger(BlogPageImageGenerateProcessor.name);
  constructor(private readonly generateService: BlogPageImageGenerateService) { super(); }
  async process(job: Job<BlogPageImageGenerateJobData>): Promise<void> {
    this.logger.log(`[${job.name}] started`);
    await this.generateService.processJob(String(job.id ?? ''), job.data);
    this.logger.log(`[${job.name}] finished`);
  }
}
