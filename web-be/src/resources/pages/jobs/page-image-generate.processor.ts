import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { CMS_PAGE_IMAGE_GENERATE_CONCURRENCY, CMS_PAGE_IMAGE_GENERATE_QUEUE } from '../pages.constants.js';
import { PageImageGenerateService, type PageImageGenerateJobData } from '../page-image-generate.service.js';

@Processor(CMS_PAGE_IMAGE_GENERATE_QUEUE, { concurrency: CMS_PAGE_IMAGE_GENERATE_CONCURRENCY })
export class PageImageGenerateProcessor extends WorkerHost {
  private readonly logger = new Logger(PageImageGenerateProcessor.name);
  constructor(private readonly generateService: PageImageGenerateService) { super(); }
  async process(job: Job<PageImageGenerateJobData>): Promise<void> {
    this.logger.log(`[${job.name}] started`);
    await this.generateService.processJob(String(job.id ?? ''), job.data);
    this.logger.log(`[${job.name}] finished`);
  }
}
