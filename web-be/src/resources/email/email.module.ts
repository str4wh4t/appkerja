import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JobQueueModule } from '../../jobs/job-queue.module.js';
import { User, UserStatus } from '../users/entities/index.js';
import { AuthSession } from '../auth/entities/auth-session.entity.js';
import { EmailActionToken } from './entities/email-action-token.entity.js';
import { EmailService } from './email.service.js';
import { EmailDeliveryProcessor } from './jobs/email-delivery.processor.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, UserStatus, AuthSession, EmailActionToken]),
    JobQueueModule,
  ],
  providers: [EmailService, EmailDeliveryProcessor],
  exports: [EmailService],
})
export class EmailModule {}
