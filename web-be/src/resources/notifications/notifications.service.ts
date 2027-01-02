import { normalizePagination } from '../../common/pagination/pagination.js';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { Notification } from './entities/notification.entity.js';
import { NotificationPaginationResponse } from './dto/index.js';
import { User } from '../users/entities/user.entity.js';
import { SUPERADMIN_ROLE_CODE } from '../roles/entities/role.entity.js';
import {
  activeRolePermissionCodes,
  isActiveSuperadmin,
} from '../auth/session-access.js';
import {
  NOTIFICATION_PERMISSION_BY_SOURCE,
  NOTIFICATION_SOURCE_MESSAGE,
} from './notifications.constants.js';

type NotificationViewer = Pick<
  User,
  'id' | 'activeTenantId' | 'activeRoleCode' | 'roles'
>;

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepository: Repository<Notification>,
  ) {}

  async create(input: {
    userId: string;
    type: string;
    title: string;
    body?: string | null;
    sourceType: string;
    sourceId: string;
    tenantId?: string | null;
    actionPath?: string | null;
  }): Promise<Notification> {
    return this.notificationRepository.save(
      this.notificationRepository.create({
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body ?? null,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        tenantId: input.tenantId ?? null,
        actionPath: input.actionPath ?? null,
        readAt: null,
      }),
    );
  }

  async createForPermissionRecipients(
    manager: EntityManager,
    input: {
      tenantId: string;
      permissionCode: string;
      type: string;
      title: string;
      body?: string | null;
      sourceType: string;
      sourceId: string;
      actionPath: string;
    },
  ): Promise<void> {
    const userIds = await this.findRecipientUserIds(
      manager,
      input.tenantId,
      input.permissionCode,
    );
    if (userIds.length === 0) return;
    await manager.insert(
      Notification,
      userIds.map((userId) => ({
        userId,
        type: input.type,
        title: input.title.slice(0, 200),
        body: input.body ?? null,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        tenantId: input.tenantId,
        actionPath: input.actionPath,
        readAt: null,
      })),
    );
  }

  async countUnread(viewer: NotificationViewer): Promise<number> {
    const qb = this.visibleQuery(viewer);
    if (!qb) return 0;
    return qb.andWhere('notification.readAt IS NULL').getCount();
  }

  async findAllPaginated(
    viewer: NotificationViewer,
    page = 1,
    limit = 10,
    unreadOnly = false,
  ): Promise<NotificationPaginationResponse> {
    const { page: currentPage, limit: take } = normalizePagination(page, limit);
    const qb = this.visibleQuery(viewer);
    if (!qb) {
      return {
        data: [],
        total: 0,
        page: currentPage,
        limit: take,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      };
    }
    if (unreadOnly) qb.andWhere('notification.readAt IS NULL');
    const [data, total] = await qb
      .orderBy('notification.createdAt', 'DESC')
      .skip((currentPage - 1) * take)
      .take(take)
      .getManyAndCount();
    const totalPages = Math.max(Math.ceil(total / take), 1);
    return {
      data,
      total,
      page: currentPage,
      limit: take,
      totalPages,
      hasNextPage: currentPage < totalPages,
      hasPreviousPage: currentPage > 1,
    };
  }

  async markAsRead(viewer: NotificationViewer, id: string): Promise<Notification> {
    const row = await this.notificationRepository.findOne({
      where: { id, userId: viewer.id },
    });
    if (!row || !this.isVisible(viewer, row)) {
      throw new NotFoundException('Notification not found.');
    }
    if (!row.readAt) {
      row.readAt = new Date();
      await this.notificationRepository.save(row);
    }
    return row;
  }

  async markAllAsRead(viewer: NotificationViewer): Promise<boolean> {
    const qb = this.visibleQuery(viewer);
    if (!qb) return true;
    const rows = await qb
      .andWhere('notification.readAt IS NULL')
      .select('notification.id')
      .getMany();
    if (rows.length === 0) return true;
    await this.notificationRepository
      .createQueryBuilder()
      .update(Notification)
      .set({ readAt: new Date() })
      .whereInIds(rows.map((row) => row.id))
      .execute();
    return true;
  }

  async markReadBySource(
    userId: string,
    sourceType: string,
    sourceId: string,
  ): Promise<void> {
    await this.notificationRepository
      .createQueryBuilder()
      .update(Notification)
      .set({ readAt: new Date() })
      .where('"userId" = :userId', { userId })
      .andWhere('"sourceType" = :sourceType', { sourceType })
      .andWhere('"sourceId" = :sourceId', { sourceId })
      .andWhere('"readAt" IS NULL')
      .execute();
  }

  async deleteBySource(
    sourceType: string,
    sourceId: string,
    manager?: EntityManager,
  ): Promise<void> {
    const repository = manager
      ? manager.getRepository(Notification)
      : this.notificationRepository;
    await repository.delete({ sourceType, sourceId });
  }

  async deleteBySources(
    sourceType: string,
    sourceIds: string[],
    manager?: EntityManager,
  ): Promise<void> {
    if (sourceIds.length === 0) return;
    const repository = manager
      ? manager.getRepository(Notification)
      : this.notificationRepository;
    await repository
      .createQueryBuilder()
      .delete()
      .from(Notification)
      .where('"sourceType" = :sourceType', { sourceType })
      .andWhere('"sourceId" IN (:...sourceIds)', { sourceIds })
      .execute();
  }

  private async findRecipientUserIds(
    manager: EntityManager,
    tenantId: string,
    permissionCode: string,
  ): Promise<string[]> {
    const rows: Array<{ id: string }> = await manager.query(
      `SELECT DISTINCT u.id
       FROM users u
       INNER JOIN user_statuses s ON s.id = u."statusId"
       WHERE u."deletedAt" IS NULL
         AND s.code = 'active'
         AND (
           EXISTS (
             SELECT 1
             FROM user_roles ur
             INNER JOIN roles r ON r.id = ur."roleId"
             WHERE ur."userId" = u.id
               AND r.code = $1
           )
           OR EXISTS (
             SELECT 1
             FROM user_roles ur
             INNER JOIN role_permissions rp
               ON rp."roleId" = ur."roleId"
              AND rp."tenantId" = ur."tenantId"
             INNER JOIN permissions p ON p.id = rp."permissionId"
             WHERE ur."userId" = u.id
               AND ur."tenantId" = $2
               AND p.code = $3
           )
         )`,
      [SUPERADMIN_ROLE_CODE, tenantId, permissionCode],
    );
    return rows.map((row) => row.id);
  }

  private visibleQuery(
    viewer: NotificationViewer,
  ): SelectQueryBuilder<Notification> | null {
    const tenantId = String(viewer.activeTenantId || '').trim();
    if (!tenantId) return null;
    const qb = this.notificationRepository
      .createQueryBuilder('notification')
      .where('notification.userId = :userId', { userId: viewer.id })
      .andWhere('notification.tenantId = :tenantId', { tenantId });
    if (isActiveSuperadmin(viewer)) return qb;

    const permissionCodes = activeRolePermissionCodes(viewer);
    const allowedSources = [NOTIFICATION_SOURCE_MESSAGE];
    for (const [sourceType, permissionCode] of Object.entries(
      NOTIFICATION_PERMISSION_BY_SOURCE,
    )) {
      if (permissionCodes.has(permissionCode)) allowedSources.push(sourceType);
    }
    return qb.andWhere('notification.sourceType IN (:...allowedSources)', {
      allowedSources,
    });
  }

  private isVisible(viewer: NotificationViewer, row: Notification): boolean {
    const tenantId = String(viewer.activeTenantId || '').trim();
    if (!tenantId || row.tenantId !== tenantId || row.userId !== viewer.id) {
      return false;
    }
    if (isActiveSuperadmin(viewer)) return true;
    if (row.sourceType === NOTIFICATION_SOURCE_MESSAGE) return true;
    const permissionCode = NOTIFICATION_PERMISSION_BY_SOURCE[row.sourceType];
    if (!permissionCode) return false;
    return activeRolePermissionCodes(viewer).has(permissionCode);
  }
}
