import { BadRequestException, Injectable } from '@nestjs/common';
import { LOGS_DIR } from '../common/logger/app-logger.js';
import {
  filterLogEntries,
  listLogFiles,
  paginateLogEntries,
  readLogFileEntries,
  type LogFileInfo,
} from './log-files.js';
import type {
  LogsPaginationInput,
  LogsPaginationResponse,
} from './dto/index.js';

@Injectable()
export class LogsService {
  async findFiles(): Promise<LogFileInfo[]> {
    return listLogFiles(LOGS_DIR);
  }

  async findEntriesPaginated(
    input?: LogsPaginationInput,
  ): Promise<LogsPaginationResponse> {
    const filename = String(input?.filename || '').trim();
    if (!filename) {
      throw new BadRequestException('Log file is required');
    }

    const entries = filterLogEntries(
      await readLogFileEntries(LOGS_DIR, filename),
      {
        search: input?.search,
        level: input?.level,
      },
    );

    return paginateLogEntries(filename, entries, {
      page: input?.page,
      limit: input?.limit,
      descending: input?.descending,
    });
  }
}
