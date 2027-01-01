import { Module } from '@nestjs/common';
import { LogsQuery } from './resolvers/index.js';
import { LogsService } from './logs.service.js';

@Module({
  providers: [LogsService, LogsQuery],
})
export class LogsModule {}
