import { UseGuards } from '@nestjs/common';
import { Args, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Roles } from '../resources/auth/decorators/index.js';
import { RolesGuard } from '../resources/auth/guards/index.js';
import { SUPERADMIN_ROLE_CODE } from '../resources/roles/entities/role.entity.js';
import { JobQueueMonitorType } from './dto/job-queue-monitor.type.js';
import { JobQueueMonitorService } from './job-queue-monitor.service.js';
import { MONITORED_JOB_QUEUE_NAMES } from './monitored-queues.js';

@Resolver()
@UseGuards(RolesGuard)
@Roles(SUPERADMIN_ROLE_CODE)
export class JobQueueResolver {
  constructor(private readonly jobQueueMonitorService: JobQueueMonitorService) {}

  @Query(() => [String], {
    name: 'jobQueueNames',
    description:
      'Daftar nama queue BullMQ yang boleh dimonitor (whitelist). Operasional / admin.',
  })
  jobQueueNames(): string[] {
    return [...MONITORED_JOB_QUEUE_NAMES];
  }

  @Query(() => JobQueueMonitorType, {
    name: 'jobQueueMonitor',
    description:
      'Statistik, jadwal repeat/cron, current jobs waiting/active, dan riwayat job completed/failed untuk satu queue.',
  })
  async jobQueueMonitor(
    @Args('queueName', { type: () => String }) queueName: string,
  ): Promise<JobQueueMonitorType> {
    return this.jobQueueMonitorService.getMonitor(queueName);
  }

  @Mutation(() => Int, {
    name: 'jobQueueClearHistory',
    description: 'Hapus riwayat completed/failed pada queue yang dipilih (whitelist).',
  })
  async jobQueueClearHistory(
    @Args('queueName', { type: () => String }) queueName: string,
  ): Promise<number> {
    return this.jobQueueMonitorService.clearHistory(queueName);
  }
}
