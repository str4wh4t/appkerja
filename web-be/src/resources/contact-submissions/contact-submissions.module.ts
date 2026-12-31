import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContactSubmission } from './entities/contact-submission.entity.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { StorageModule } from '../../storage/storage.module.js';
import { JobQueueModule } from '../../jobs/job-queue.module.js';
import { EmailModule } from '../email/email.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { ContactSubmissionsService } from './contact-submissions.service.js';
import { ContactSubmissionsQuery } from './resolvers/contact-submissions.query.js';
import { ContactSubmissionsMutation } from './resolvers/contact-submissions.mutation.js';
import { ContactReplyProcessor } from './jobs/contact-reply.processor.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([ContactSubmission, Tenant]),
    StorageModule,
    JobQueueModule,
    EmailModule,
    NotificationsModule,
  ],
  providers: [
    ContactSubmissionsService,
    ContactSubmissionsQuery,
    ContactSubmissionsMutation,
    ContactReplyProcessor,
  ],
  exports: [ContactSubmissionsService],
})
export class ContactSubmissionsModule {}