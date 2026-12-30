/**
 * Whitelist of BullMQ queue names exposed by `jobQueueMonitor` / `jobQueueClearHistory`.
 * When adding a new scheduled queue:
 * 1. Register its processor/scheduler as today.
 * 2. Add the queue name here.
 * 3. Register the queue in `JobQueueModule` (same names).
 */
export const MONITORED_JOB_QUEUE_NAMES = [
  'auth-session-retention',
  'blog-post-image-generate',
  'blog-page-image-generate',
  'tenant-brand-logo-generate',
  'email-delivery',
  'contact-reply-delivery',
] as const;

export type MonitoredJobQueueName = (typeof MONITORED_JOB_QUEUE_NAMES)[number];

export function isMonitoredJobQueue(name: string): name is MonitoredJobQueueName {
  const trimmed = String(name ?? '').trim();
  return (MONITORED_JOB_QUEUE_NAMES as readonly string[]).includes(trimmed);
}
