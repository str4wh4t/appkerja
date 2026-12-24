import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class JobQueueScheduleType {
  @Field(() => String)
  key: string;

  @Field(() => String)
  name: string;

  @Field(() => String, { nullable: true })
  pattern: string | null;

  @Field(() => String, { nullable: true })
  timezone: string | null;

  @Field(() => Date, { nullable: true })
  nextRunAt: Date | null;
}

@ObjectType()
export class JobQueueHistoryItemType {
  @Field(() => String)
  id: string;

  @Field(() => String)
  name: string;

  @Field(() => String)
  state: string;

  @Field(() => Date, { nullable: true })
  processedAt: Date | null;

  @Field(() => Date, { nullable: true })
  finishedAt: Date | null;

  @Field(() => String, { nullable: true })
  failedReason: string | null;
}

@ObjectType()
export class JobQueueCurrentItemType {
  @Field(() => String)
  id: string;

  @Field(() => String)
  name: string;

  @Field(() => String)
  state: string;

  @Field(() => Date, { nullable: true })
  processedAt: Date | null;
}

@ObjectType()
export class JobQueueMonitorType {
  @Field(() => String)
  queueName: string;

  @Field(() => [JobQueueScheduleType])
  schedules: JobQueueScheduleType[];

  @Field(() => [JobQueueHistoryItemType])
  history: JobQueueHistoryItemType[];

  @Field(() => [JobQueueCurrentItemType])
  currentJobs: JobQueueCurrentItemType[];

  @Field(() => Int)
  waitingCount: number;

  @Field(() => Int)
  activeCount: number;

  @Field(() => Int)
  failedCount: number;

  @Field(() => Int)
  completedCount: number;
}
