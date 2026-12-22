import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Notification } from './entities/notification.entity.js';
import { NotificationPaginationResponse } from './dto/index.js';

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

  async countUnread(userId: string): Promise<number> {
    return this.notificationRepository.count({
      where: { userId, readAt: IsNull() },
    });
  }

  async findAllPaginated(
    userId: string,
    page = 1,
    limit = 10,
    unreadOnly = false,
  ): Promise<NotificationPaginationResponse> {
    const take = Math.min(Math.max(limit, 1), 250);
    const currentPage = Math.max(page, 1);
    const [data, total] = await this.notificationRepository.findAndCount({
      where: unreadOnly
        ? { userId, readAt: IsNull() }
        : { userId },
      order: { createdAt: 'DESC' },
      skip: (currentPage - 1) * take,
      take,
    });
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

  async markAsRead(userId: string, id: string): Promise<Notification> {
    const row = await this.notificationRepository.findOne({
      where: { id, userId },
    });
    if (!row) {
      throw new NotFoundException('Notification not found.');
    }
    if (!row.readAt) {
      row.readAt = new Date();
      await this.notificationRepository.save(row);
    }
    return row;
  }

  async markAllAsRead(userId: string): Promise<boolean> {
    await this.notificationRepository
      .createQueryBuilder()
      .update(Notification)
      .set({ readAt: new Date() })
      .where('"userId" = :userId', { userId })
      .andWhere('"readAt" IS NULL')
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

  async deleteBySource(sourceType: string, sourceId: string): Promise<void> {
    await this.notificationRepository.delete({ sourceType, sourceId });
  }
}
