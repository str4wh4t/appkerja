export const AUTH_SESSION_RETENTION_QUEUE = 'auth-session-retention';
export const AUTH_SESSION_RETENTION_JOB = 'cleanup-auth-sessions';

/** Keep audit rows for 7 days after they are no longer active. */
export const AUTH_SESSION_RETENTION_DAYS = 7;
/** Run daily at 01:00 in WIB (Asia/Jakarta). */
export const AUTH_SESSION_RETENTION_CRON = '0 1 * * *';
export const AUTH_SESSION_RETENTION_TIMEZONE = 'Asia/Jakarta';
