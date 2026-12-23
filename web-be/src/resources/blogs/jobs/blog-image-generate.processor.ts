import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  BLOG_IMAGE_GENERATE_CONCURRENCY,
  BLOG_IMAGE_GENERATE_QUEUE,
} from '../blogs.constants.js';
import {
  BlogImageGenerateService,
  type BlogImageGenerateJobData,
} from '../blog-image-generate.service.js';

@Processor(BLOG_IMAGE_GENERATE_QUEUE, {
  concurrency: BLOG_IMAGE_GENERATE_CONCURRENCY,
})
export class BlogImageGenerateProcessor extends WorkerHost {
  private readonly logger = new Logger(BlogImageGenerateProcessor.name);

  constructor(private readonly generateService: BlogImageGenerateService) {
    super();
  }

  async process(job: Job<BlogImageGenerateJobData>): Promise<void> {
    this.logger.log(`[${job.name}] started`);
    await this.generateService.processJob(String(job.id ?? ''), job.data);
    this.logger.log(`[${job.name}] finished`);
  }
}
