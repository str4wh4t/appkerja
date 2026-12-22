import { describe, expect, it } from 'bun:test';
import { NotificationsService } from './notifications.service.js';

describe('NotificationsService history page', () => {
  it('uses the list default of 10 and caps the history list at 250 rows', async () => {
    const service = Object.create(
      NotificationsService.prototype,
    ) as NotificationsService;
    let capturedTake = 0;
    let capturedWhere: unknown;
    (service as any).notificationRepository = {
      findAndCount: async (options: { take: number; where: unknown }) => {
        capturedTake = options.take;
        capturedWhere = options.where;
        return [[], 0];
      },
    };

    const first = await service.findAllPaginated('user-a');
    expect(capturedTake).toBe(10);
    expect(first.limit).toBe(10);
    expect(capturedWhere).toEqual({ userId: 'user-a' });

    const capped = await service.findAllPaginated('user-a', 1, 400);
    expect(capturedTake).toBe(250);
    expect(capped.limit).toBe(250);
  });

  it('returns only unread rows when unreadOnly is true', async () => {
    const service = Object.create(
      NotificationsService.prototype,
    ) as NotificationsService;
    let capturedWhere: { userId?: string; readAt?: unknown } = {};
    (service as any).notificationRepository = {
      findAndCount: async (options: {
        where: { userId?: string; readAt?: unknown };
      }) => {
        capturedWhere = options.where;
        return [[], 0];
      },
    };

    await service.findAllPaginated('user-a', 1, 10, true);
    expect(capturedWhere.userId).toBe('user-a');
    expect(capturedWhere.readAt).toBeDefined();
  });

  it('keeps a bell-sized unread page at the requested limit', async () => {
    const service = Object.create(
      NotificationsService.prototype,
    ) as NotificationsService;
    let capturedTake = 0;
    (service as any).notificationRepository = {
      findAndCount: async (options: { take: number }) => {
        capturedTake = options.take;
        return [[], 0];
      },
    };

    const result = await service.findAllPaginated('user-a', 1, 20, true);
    expect(capturedTake).toBe(20);
    expect(result.limit).toBe(20);
  });
});
