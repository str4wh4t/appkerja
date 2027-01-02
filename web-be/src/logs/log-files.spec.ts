import { afterEach, describe, expect, it } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import {
  filterLogEntries,
  isAllowedLogFileName,
  listLogFiles,
  paginateLogEntries,
  parseLogEntries,
  readLogFileEntries,
  resolveLogFilePath,
} from './log-files.js';

const tempDirs: string[] = [];

async function makeTempLogsDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'blackpearl-logs-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('log file names', () => {
  it('allows daily app and error files, including size rotations', () => {
    expect(isAllowedLogFileName('app-2026-12-20.log')).toBe(true);
    expect(isAllowedLogFileName('error-2026-12-20.log')).toBe(true);
    expect(isAllowedLogFileName('app-2026-12-20.log.1')).toBe(true);
  });

  it('rejects path traversal and unrelated files', () => {
    expect(isAllowedLogFileName('../app-2026-12-20.log')).toBe(false);
    expect(isAllowedLogFileName('.gitkeep')).toBe(false);
    expect(isAllowedLogFileName('audit.json')).toBe(false);
    expect(() => resolveLogFilePath('/tmp/logs', '../secret.log')).toThrow(
      BadRequestException,
    );
  });
});

describe('parseLogEntries', () => {
  it('groups stack lines with the preceding entry', () => {
    const entries = parseLogEntries(
      [
        '2026-12-20 04:19:11 ERROR [AuthService] Password login failed: Invalid credentials',
        'UnauthorizedException: Invalid credentials',
        '    at validateUser (/app/src/auth.service.ts:1:1)',
        '2026-12-20 04:19:12 INFO [Bootstrap] Application is running',
        '',
      ].join('\n'),
      'error-2026-12-20.log',
    );

    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      id: 'error-2026-12-20.log:1',
      timestamp: '2026-12-20 04:19:11',
      level: 'ERROR',
      context: 'AuthService',
      message: 'Password login failed: Invalid credentials',
    });
    expect(entries[0]?.stack).toContain('UnauthorizedException: Invalid credentials');
    expect(entries[1]?.message).toBe('Application is running');
    expect(entries[1]?.stack).toBeNull();
  });
});

describe('list and read log files', () => {
  it('lists only allowed files, newest date first', async () => {
    const dir = await makeTempLogsDir();
    await fs.writeFile(path.join(dir, 'app-2026-12-19.log'), 'old\n');
    await fs.writeFile(path.join(dir, 'error-2026-12-20.log'), 'err\n');
    await fs.writeFile(path.join(dir, 'app-2026-12-20.log'), 'app\n');
    await fs.writeFile(path.join(dir, '.gitkeep'), '');
    await fs.writeFile(path.join(dir, 'notes.txt'), 'nope\n');

    const files = await listLogFiles(dir);
    expect(files.map((file) => file.filename)).toEqual([
      'app-2026-12-20.log',
      'error-2026-12-20.log',
      'app-2026-12-19.log',
    ]);
  });

  it('rejects a missing allowed file', async () => {
    const dir = await makeTempLogsDir();
    await expect(
      readLogFileEntries(dir, 'app-2026-12-20.log'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('filter and paginate', () => {
  const entries = parseLogEntries(
    [
      '2026-12-20 04:00:00 INFO [Bootstrap] started',
      '2026-12-20 04:01:00 ERROR [AuthService] Password login failed: Invalid credentials',
      '2026-12-20 04:02:00 WARN [GraphQL] slow query',
    ].join('\n'),
    'app-2026-12-20.log',
  );

  it('filters by level and search', () => {
    expect(filterLogEntries(entries, { level: 'ERROR' })).toHaveLength(1);
    expect(
      filterLogEntries(entries, { search: 'password login' })[0]?.context,
    ).toBe('AuthService');
  });

  it('returns newest entries first and paginates', () => {
    const page = paginateLogEntries('app-2026-12-20.log', entries, {
      page: 1,
      limit: 2,
    });
    expect(page.total).toBe(3);
    expect(page.data.map((entry) => entry.level)).toEqual(['WARN', 'ERROR']);
    expect(page.hasNextPage).toBe(true);
    expect(page.hasPreviousPage).toBe(false);
  });
});
