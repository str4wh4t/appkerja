import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  BLOG_POST_IMAGE_GENERATE_CONCURRENCY,
  BLOG_POST_IMAGE_GENERATE_QUEUE,
} from '../blog-posts.constants.js';
import {
  BlogPostImageGenerateService,
  type BlogPostImageGenerateJobData,
} from '../blog-post-image-generate.service.js';

@Processor(BLOG_POST_IMAGE_GENERATE_QUEUE, {
  concurrency: BLOG_POST_IMAGE_GENERATE_CONCURRENCY,
})
export class BlogPostImageGenerateProcessor extends WorkerHost {
  private readonly logger = new Logger(BlogPostImageGenerateProcessor.name);

  constructor(private readonly generateService: BlogPostImageGenerateService) {
    super();
  }

  async process(job: Job<BlogPostImageGenerateJobData>): Promise<void> {
    this.logger.log(`[${job.name}] started`);
    await this.generateService.processJob(String(job.id ?? ''), job.data);
    this.logger.log(`[${job.name}] finished`);
  }
}
