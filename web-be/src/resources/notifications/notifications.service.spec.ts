import { describe, expect, it } from 'bun:test';
import { NotificationsService } from './notifications.service.js';

const viewer = {
  id: 'user-a',
  activeTenantId: 'tenant-a',
  activeRoleCode: 'admin',
  roles: [
    {
      code: 'admin',
      permissions: [{ code: 'contact_submissions.read' }],
    },
  ],
};

function mockQueryBuilder(capture: {
  take?: number;
  unread?: boolean;
  sources?: string[];
}) {
  const qb: any = {
    where: () => qb,
    andWhere: (clause: string, params?: { allowedSources?: string[] }) => {
      if (clause.includes('readAt')) capture.unread = true;
      if (params?.allowedSources) capture.sources = params.allowedSources;
      return qb;
    },
    orderBy: () => qb,
    skip: () => qb,
    take: (value: number) => {
      capture.take = value;
      return qb;
    },
    getManyAndCount: async () => [[], 0],
    getCount: async () => 0,
  };
  return qb;
}

describe('NotificationsService history page', () => {
  it('uses the list default of 10 and caps the history list at 250 rows', async () => {
    const service = Object.create(
      NotificationsService.prototype,
    ) as NotificationsService;
    const capture: { take?: number } = {};
    (service as any).notificationRepository = {
      createQueryBuilder: () => mockQueryBuilder(capture),
    };

    const first = await service.findAllPaginated(viewer as any);
    expect(capture.take).toBe(10);
    expect(first.limit).toBe(10);

    const capped = await service.findAllPaginated(viewer as any, 1, 400);
    expect(capture.take).toBe(250);
    expect(capped.limit).toBe(250);
  });

  it('returns only unread rows when unreadOnly is true', async () => {
    const service = Object.create(
      NotificationsService.prototype,
    ) as NotificationsService;
    const capture: { unread?: boolean; sources?: string[] } = {};
    (service as any).notificationRepository = {
      createQueryBuilder: () => mockQueryBuilder(capture),
    };

    await service.findAllPaginated(viewer as any, 1, 10, true);
    expect(capture.unread).toBe(true);
    expect(capture.sources).toEqual(['message', 'contact_submission']);
  });

  it('keeps a bell-sized unread page at the requested limit', async () => {
    const service = Object.create(
      NotificationsService.prototype,
    ) as NotificationsService;
    const capture: { take?: number } = {};
    (service as any).notificationRepository = {
      createQueryBuilder: () => mockQueryBuilder(capture),
    };

    const result = await service.findAllPaginated(viewer as any, 1, 20, true);
    expect(capture.take).toBe(20);
    expect(result.limit).toBe(20);
  });

  it('returns an empty page when the session has no active tenant', async () => {
    const service = Object.create(
      NotificationsService.prototype,
    ) as NotificationsService;
    const result = await service.findAllPaginated(
      { ...viewer, activeTenantId: null } as any,
      1,
      10,
    );
    expect(result.data).toEqual([]);
    expect(result.total).toBe(0);
  });
});
