import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  CONTACT_REPLY_CONCURRENCY,
  CONTACT_REPLY_QUEUE,
  type ContactReplyJobData,
} from '../contact-reply.constants.js';
import { ContactSubmissionsService } from '../contact-submissions.service.js';
import { EmailService } from '../../email/email.service.js';

@Processor(CONTACT_REPLY_QUEUE, { concurrency: CONTACT_REPLY_CONCURRENCY })
export class ContactReplyProcessor extends WorkerHost {
  private readonly logger = new Logger(ContactReplyProcessor.name);

  constructor(
    private readonly contactSubmissionsService: ContactSubmissionsService,
    private readonly emailService: EmailService,
  ) {
    super();
  }

  async process(job: Job<ContactReplyJobData>): Promise<void> {
    try {
      await this.contactSubmissionsService.deliverReplyEmail(job.data, this.emailService);
    } catch (error) {
      this.logger.error(
        `Contact reply job failed (${job.data.submissionId}).`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }
}