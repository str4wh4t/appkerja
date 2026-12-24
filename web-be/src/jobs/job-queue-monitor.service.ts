import { BadRequestException, Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { getQueueToken } from '@nestjs/bullmq';
import { Queue, type JobSchedulerJson } from 'bullmq';
import { JobQueueMonitorType } from './dto/job-queue-monitor.type.js';
import { isMonitoredJobQueue } from './monitored-queues.js';

@Injectable()
export class JobQueueMonitorService {
  constructor(private readonly moduleRef: ModuleRef) {}

  private getQueueOrThrow(queueName: string): Queue {
    const normalized = String(queueName ?? '').trim();
    if (!normalized) {
      throw new BadRequestException('queueName is required');
    }
    if (!isMonitoredJobQueue(normalized)) {
      throw new BadRequestException(`Unknown or disallowed job queue: ${normalized}`);
    }
    try {
      return this.moduleRef.get<Queue>(getQueueToken(normalized), {
        strict: false,
      });
    } catch {
      throw new BadRequestException(`Job queue is not registered: ${normalized}`);
    }
  }

  async getMonitor(queueName: string): Promise<JobQueueMonitorType> {
    const queue = this.getQueueOrThrow(queueName);
    const normalizedName = String(queueName).trim();

    const [waitingCount, activeCount, failedCount, completedCount, waitingJobs, activeJobs] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getFailedCount(),
      queue.getCompletedCount(),
      queue.getJobs(['waiting'], 0, 99),
      queue.getJobs(['active'], 0, 99),
    ]);

    let scheduleRows: Array<{
      key?: string;
      id?: string | null;
      name?: string;
      pattern?: string | null;
      tz?: string | null;
      next?: number | null;
      nextMillis?: number | null;
    }> = [];

    try {
      const schedulers = await queue.getJobSchedulers(0, 20, true);
      scheduleRows = schedulers.map((row: JobSchedulerJson) => {
        const r = row as JobSchedulerJson & { nextMillis?: number };
        return {
          key: r.key,
          id: r.id ?? null,
          name: r.name,
          pattern: r.pattern ?? null,
          tz: r.tz ?? null,
          next:
            typeof r.next === 'number' && Number.isFinite(r.next) ? r.next : null,
          nextMillis:
            typeof r.nextMillis === 'number' && Number.isFinite(r.nextMillis)
              ? r.nextMillis
              : null,
        };
      });
    } catch {
      const repeatables = await queue.getRepeatableJobs(0, 20, true);
      scheduleRows = repeatables.map((row) => ({
        key: row.key,
        id: row.id ?? null,
        name: row.name,
        pattern: row.pattern ?? null,
        tz: row.tz ?? null,
        next: Number.isFinite(row.next) ? row.next : null,
      }));
    }

    const historyLimit = 100;
    const jobs = await queue.getJobs(['completed', 'failed'], 0, historyLimit - 1);
    const history = jobs
      .map((job) => ({
        id: String(job.id ?? ''),
        name: job.name,
        state: job.finishedOn ? (job.failedReason ? 'failed' : 'completed') : 'unknown',
        processedAt: job.processedOn ? new Date(job.processedOn) : null,
        finishedAt: job.finishedOn ? new Date(job.finishedOn) : null,
        failedReason: job.failedReason || null,
      }))
      .filter((row) => row.id);

    return {
      queueName: normalizedName,
      schedules: scheduleRows.map((row) => ({
        key: String(row.key || row.id || ''),
        name: String(row.name || ''),
        pattern: row.pattern ?? null,
        timezone: row.tz ?? null,
        nextRunAt: row.next
          ? new Date(row.next)
          : row.nextMillis
            ? new Date(row.nextMillis)
            : null,
      })),
      currentJobs: [
        ...waitingJobs.map((job) => ({
          id: String(job.id ?? ''),
          name: job.name,
          state: 'waiting',
          processedAt: job.processedOn ? new Date(job.processedOn) : null,
        })),
        ...activeJobs.map((job) => ({
          id: String(job.id ?? ''),
          name: job.name,
          state: 'active',
          processedAt: job.processedOn ? new Date(job.processedOn) : null,
        })),
      ].filter((row) => row.id),
      history,
      waitingCount,
      activeCount,
      failedCount,
      completedCount,
    };
  }

  async clearHistory(queueName: string): Promise<number> {
    const queue = this.getQueueOrThrow(queueName);
    const [clearedCompleted, clearedFailed] = await Promise.all([
      queue.clean(0, 10_000, 'completed'),
      queue.clean(0, 10_000, 'failed'),
    ]);
    return clearedCompleted.length + clearedFailed.length;
  }
}
