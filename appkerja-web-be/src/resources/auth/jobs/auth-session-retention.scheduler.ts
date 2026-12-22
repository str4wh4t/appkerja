import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Queue } from 'bullmq';
import {
  AUTH_SESSION_RETENTION_CRON,
  AUTH_SESSION_RETENTION_JOB,
  AUTH_SESSION_RETENTION_QUEUE,
  AUTH_SESSION_RETENTION_TIMEZONE,
} from './auth-session-retention.constants.js';

@Injectable()
export class AuthSessionRetentionScheduler implements OnModuleInit {
  private readonly logger = new Logger(AuthSessionRetentionScheduler.name);

  constructor(
    @InjectQueue(AUTH_SESSION_RETENTION_QUEUE)
    private readonly retentionQueue: Queue,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.retentionQueue.add(
      AUTH_SESSION_RETENTION_JOB,
      {},
      {
        jobId: AUTH_SESSION_RETENTION_JOB,
        repeat: {
          pattern: AUTH_SESSION_RETENTION_CRON,
          tz: AUTH_SESSION_RETENTION_TIMEZONE,
        },
        removeOnComplete: 5,
        removeOnFail: 10,
      },
    );
    this.logger.log(
      `Scheduled ${AUTH_SESSION_RETENTION_JOB} at ${AUTH_SESSION_RETENTION_CRON} (${AUTH_SESSION_RETENTION_TIMEZONE})`,
    );
  }
}
