import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { TENANT_BRAND_LOGO_GENERATE_CONCURRENCY, TENANT_BRAND_LOGO_QUEUE, type TenantBrandLogoGenerateJobData } from './tenant-brand-logo.constants.js';
import { TenantsService } from './tenants.service.js';
import { UploadService } from '../../storage/upload.service.js';

@Injectable()
@Processor(TENANT_BRAND_LOGO_QUEUE, { concurrency: TENANT_BRAND_LOGO_GENERATE_CONCURRENCY })
export class TenantBrandLogoProcessor extends WorkerHost {
  private readonly logger = new Logger(TenantBrandLogoProcessor.name);

  constructor(private readonly tenantsService: TenantsService, private readonly uploadService: UploadService) {
    super();
  }

  async process(job: Job<TenantBrandLogoGenerateJobData>): Promise<void> {
    this.logger.log(`[${job.name}] started`);
    try {
      await this.tenantsService.processBrandLogoJob(job.data);
      this.logger.log(`[${job.name}] finished`);
    } finally {
      await this.uploadService.removeTemporaryTenantBrandLogo(job.data.tempFilePath);
    }
  }
}
