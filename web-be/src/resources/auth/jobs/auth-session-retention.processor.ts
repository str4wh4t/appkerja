import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { Job } from 'bullmq';
import { IsNull, LessThan, Repository } from 'typeorm';
import { AuthSession } from '../entities/auth-session.entity.js';
import {
  AUTH_SESSION_RETENTION_DAYS,
  AUTH_SESSION_RETENTION_JOB,
  AUTH_SESSION_RETENTION_QUEUE,
} from './auth-session-retention.constants.js';

@Processor(AUTH_SESSION_RETENTION_QUEUE)
export class AuthSessionRetentionProcessor extends WorkerHost {
  private readonly logger = new Logger(AuthSessionRetentionProcessor.name);

  constructor(
    @InjectRepository(AuthSession)
    private readonly authSessionRepository: Repository<AuthSession>,
  ) {
    super();
  }

  async process(_job: Job): Promise<void> {
    const cutoff = new Date(
      Date.now() - AUTH_SESSION_RETENTION_DAYS * 24 * 60 * 60 * 1000,
    );

    const staleExpiredRows = await this.authSessionRepository.delete({
      revokedAt: IsNull(),
      expiresAt: LessThan(cutoff),
    });

    const staleRevokedRows = await this.authSessionRepository
      .createQueryBuilder()
      .delete()
      .from(AuthSession)
      .where('revokedAt IS NOT NULL')
      .andWhere('revokedAt < :cutoff', { cutoff })
      .execute();

    const deletedCount =
      Number(staleExpiredRows.affected ?? 0) +
      Number(staleRevokedRows.affected ?? 0);

    this.logger.log(
      `[${AUTH_SESSION_RETENTION_JOB}] deleted ${deletedCount} auth_sessions rows older than ${AUTH_SESSION_RETENTION_DAYS} days`,
    );
  }
}
