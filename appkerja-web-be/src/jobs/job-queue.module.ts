import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { MONITORED_JOB_QUEUE_NAMES } from './monitored-queues.js';
import { JobQueueMonitorService } from './job-queue-monitor.service.js';
import { JobQueueResolver } from './job-queue.resolver.js';

@Module({
  imports: [
    BullModule.registerQueue(
      ...MONITORED_JOB_QUEUE_NAMES.map((name) => ({ name })),
    ),
  ],
  providers: [JobQueueMonitorService, JobQueueResolver],
  exports: [BullModule, JobQueueMonitorService],
})
export class JobQueueModule {}
