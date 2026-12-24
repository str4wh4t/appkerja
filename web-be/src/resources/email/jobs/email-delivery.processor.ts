import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { EmailService } from '../email.service.js';
import {
  EMAIL_DELIVERY_CONCURRENCY,
  EMAIL_DELIVERY_QUEUE,
  type EmailDeliveryJobData,
} from '../email.constants.js';

@Processor(EMAIL_DELIVERY_QUEUE, { concurrency: EMAIL_DELIVERY_CONCURRENCY })
export class EmailDeliveryProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailDeliveryProcessor.name);

  constructor(private readonly emailService: EmailService) {
    super();
  }

  async process(job: Job<EmailDeliveryJobData>): Promise<void> {
    this.logger.log(`[${job.name}] started`);
    await this.emailService.processQueuedEmail(job.data);
    this.logger.log(`[${job.name}] finished`);
  }
}
