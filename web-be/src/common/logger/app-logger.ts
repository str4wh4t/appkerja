import { utilities as nestWinstonModuleUtilities } from 'nest-winston';
import { config as loadEnv } from 'dotenv';
import * as winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import * as fs from 'fs';
import * as path from 'path';

/** Direktori log aplikasi (volume Docker production: ./logs → /app/logs). */
export const LOGS_DIR = path.join(process.cwd(), 'logs');

/**
 * Logger dibuat sebelum ConfigModule, jadi env file dimuat di sini.
 * Variabel yang sudah ada di process (Docker/K8s) tidak ditimpa.
 */
function loadLoggerEnv(): void {
  loadEnv({ path: '.env.local' });
  loadEnv({ path: '.env' });
}

/** Dipakai bila `LOG_APP_MAX_FILES` / `LOG_ERROR_MAX_FILES` kosong. Prod dan dev sama. */
export const DEFAULT_LOG_MAX_FILES = '30d';

/**
 * `1d` = simpan 1 hari. Kosong memakai `fallback`.
 * Membaca `env` yang sudah terisi (process.env setelah dotenv), bukan ConfigService.
 */
export function readLogMaxFiles(
  env: NodeJS.ProcessEnv,
  envKey: string,
  fallback = DEFAULT_LOG_MAX_FILES,
): string {
  const raw = env[envKey]?.trim();
  if (!raw) {
    return fallback;
  }
  if (!/^[1-9]\d*d$/.test(raw)) {
    throw new Error(
      `${envKey} must be a day count like "1d" or "30d" (got "${raw}")`,
    );
  }
  return raw;
}

/**
 * Winston logger untuk NestJS: console + file harian di `logs/`.
 * - `app-YYYY-MM-DD.log` — semua level (audit operasional)
 * - `error-YYYY-MM-DD.log` — hanya error
 *
 * Retensi dibaca dari process.env setelah `.env.local` / `.env` dimuat:
 * `LOG_APP_MAX_FILES` dan `LOG_ERROR_MAX_FILES` (contoh `30d`).
 * Jika tidak di-set, production dan development sama-sama 30 hari.
 */
export function createAppWinstonLogger() {
  loadLoggerEnv();
  fs.mkdirSync(LOGS_DIR, { recursive: true });

  const nodeEnv = process.env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';
  const appMaxFiles = readLogMaxFiles(process.env, 'LOG_APP_MAX_FILES');
  const errorMaxFiles = readLogMaxFiles(process.env, 'LOG_ERROR_MAX_FILES');

  const fileFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.printf(({ timestamp, level, message, context, stack }) => {
      const ctx = context ? `[${context}] ` : '';
      const base = `${timestamp} ${level.toUpperCase()} ${ctx}${message}`;
      return stack ? `${base}\n${stack}` : base;
    }),
  );

  const appFileTransport = new DailyRotateFile({
    dirname: LOGS_DIR,
    filename: 'app-%DATE%.log',
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: appMaxFiles,
    level: isProduction ? 'info' : 'debug',
    format: fileFormat,
  });

  const errorFileTransport = new DailyRotateFile({
    dirname: LOGS_DIR,
    filename: 'error-%DATE%.log',
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: errorMaxFiles,
    level: 'error',
    format: fileFormat,
  });

  const consoleTransport = new winston.transports.Console({
    level: isProduction ? 'info' : 'debug',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.ms(),
      nestWinstonModuleUtilities.format.nestLike(
        (process.env.APP_SLUG || 'blackpearl').trim() || 'blackpearl',
        {
          colors: !isProduction,
          prettyPrint: true,
          processId: false,
          appName: true,
        },
      ),
    ),
  });

  const logger = winston.createLogger({
    level: isProduction ? 'info' : 'debug',
    transports: [consoleTransport, appFileTransport, errorFileTransport],
  });
  logger.info(`File log retention app=${appMaxFiles} error=${errorMaxFiles}`);
  return logger;
}
