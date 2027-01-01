import * as fs from 'fs/promises';
import * as path from 'path';
import { BadRequestException, NotFoundException } from '@nestjs/common';

export const LOG_FILE_NAME_PATTERN =
  /^(app|error)-(\d{4}-\d{2}-\d{2})\.log(?:\.\d+)?$/;

export const LOG_LEVELS = ['DEBUG', 'VERBOSE', 'INFO', 'WARN', 'ERROR'] as const;

export type LogFileKind = 'app' | 'error';

export type LogFileInfo = {
  filename: string;
  kind: LogFileKind;
  date: string;
  sizeBytes: number;
  modifiedAt: Date;
};

export type LogEntry = {
  id: string;
  timestamp: string;
  level: string;
  context: string | null;
  message: string;
  stack: string | null;
};

const ENTRY_START =
  /^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}) ([A-Z]+) (?:\[([^\]]+)\] )?(.*)$/;

export function isAllowedLogFileName(filename: string): boolean {
  return LOG_FILE_NAME_PATTERN.test(filename);
}

export function resolveLogFilePath(logsDir: string, filename: string): string {
  const trimmed = String(filename || '').trim();
  if (!isAllowedLogFileName(trimmed) || path.basename(trimmed) !== trimmed) {
    throw new BadRequestException('Invalid log file');
  }

  const root = path.resolve(logsDir);
  const resolved = path.resolve(root, trimmed);
  const prefix = root.endsWith(path.sep) ? root : `${root}${path.sep}`;
  if (resolved !== path.join(root, trimmed) || !resolved.startsWith(prefix)) {
    throw new BadRequestException('Invalid log file');
  }
  return resolved;
}

export function parseLogFileKind(filename: string): LogFileKind {
  return filename.startsWith('error-') ? 'error' : 'app';
}

export function parseLogFileDate(filename: string): string {
  const match = LOG_FILE_NAME_PATTERN.exec(filename);
  return match?.[2] ?? '';
}

export function parseLogEntries(content: string, filename: string): LogEntry[] {
  const lines = content.split(/\r?\n/);
  const entries: LogEntry[] = [];
  let current: LogEntry | null = null;
  let startLine = 0;

  const pushCurrent = () => {
    if (!current) return;
    if (current.stack) {
      current.stack = current.stack.replace(/\n+$/, '');
      if (!current.stack) current.stack = null;
    }
    entries.push(current);
    current = null;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    const match = ENTRY_START.exec(line);
    if (match) {
      pushCurrent();
      startLine = index + 1;
      current = {
        id: `${filename}:${startLine}`,
        timestamp: match[1] ?? '',
        level: match[2] ?? '',
        context: match[3] ?? null,
        message: match[4] ?? '',
        stack: null,
      };
      continue;
    }

    if (!current) {
      if (!line) continue;
      startLine = index + 1;
      current = {
        id: `${filename}:${startLine}`,
        timestamp: '',
        level: '',
        context: null,
        message: line,
        stack: null,
      };
      continue;
    }

    if (!line && !current.stack) continue;
    current.stack = current.stack ? `${current.stack}\n${line}` : line;
  }

  pushCurrent();
  return entries;
}

export async function listLogFiles(logsDir: string): Promise<LogFileInfo[]> {
  let names: string[] = [];
  try {
    names = await fs.readdir(logsDir);
  } catch (error: unknown) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: string }).code)
        : '';
    if (code === 'ENOENT') return [];
    throw error;
  }

  const files: LogFileInfo[] = [];
  for (const filename of names) {
    if (!isAllowedLogFileName(filename)) continue;
    const filePath = resolveLogFilePath(logsDir, filename);
    try {
      const stat = await fs.stat(filePath);
      if (!stat.isFile()) continue;
      files.push({
        filename,
        kind: parseLogFileKind(filename),
        date: parseLogFileDate(filename),
        sizeBytes: stat.size,
        modifiedAt: stat.mtime,
      });
    } catch {
      continue;
    }
  }

  files.sort((left, right) => {
    if (left.date !== right.date) return right.date.localeCompare(left.date);
    if (left.kind !== right.kind) return left.kind === 'app' ? -1 : 1;
    return right.filename.localeCompare(left.filename);
  });
  return files;
}

export async function readLogFileEntries(
  logsDir: string,
  filename: string,
): Promise<LogEntry[]> {
  const filePath = resolveLogFilePath(logsDir, filename);
  try {
    const content = await fs.readFile(filePath, 'utf8');
    return parseLogEntries(content, filename);
  } catch (error: unknown) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: string }).code)
        : '';
    if (code === 'ENOENT') {
      throw new NotFoundException('Log file not found');
    }
    throw error;
  }
}

export function filterLogEntries(
  entries: LogEntry[],
  options: { search?: string; level?: string },
): LogEntry[] {
  const search = String(options.search || '')
    .trim()
    .toLowerCase();
  const level = String(options.level || '')
    .trim()
    .toUpperCase();

  return entries.filter((entry) => {
    if (level && entry.level !== level) return false;
    if (!search) return true;
    const haystack = [
      entry.timestamp,
      entry.level,
      entry.context ?? '',
      entry.message,
      entry.stack ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(search);
  });
}

export function paginateLogEntries(
  filename: string,
  entries: LogEntry[],
  options: { page?: number; limit?: number; descending?: boolean },
): {
  filename: string;
  data: LogEntry[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
} {
  const page = Math.max(1, Number(options.page || 1));
  const limit = Math.min(250, Math.max(1, Number(options.limit || 10)));
  const descending = options.descending !== false;
  const ordered = descending ? [...entries].reverse() : entries;
  const total = ordered.length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  const start = (page - 1) * limit;

  return {
    filename,
    data: ordered.slice(start, start + limit),
    total,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1 && total > 0,
  };
}
