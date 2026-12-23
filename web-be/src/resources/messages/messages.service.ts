import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { FileUpload } from 'graphql-upload-ts';
import { User } from '../users/entities/user.entity.js';
import { UserTenant } from '../tenants/entities/user-tenant.entity.js';
import { UserRole } from '../user-roles/entities/user-role.entity.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { SUPERADMIN_ROLE_CODE } from '../roles/entities/role.entity.js';
import { isActiveSuperadmin } from '../auth/session-access.js';
import { UploadService } from '../../storage/upload.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { computeUserFullname } from '../users/user-fullname.util.js';
import {
  Message,
  MessageAttachment,
  MessageThread,
} from './entities/index.js';
import {
  MessageDetail,
  MessageParty,
  MessageRecipientPaginationResponse,
  MessageThreadDetail,
  MessageThreadPaginationResponse,
} from './dto/index.js';
import {
  MESSAGE_ATTACHMENT_MAX_COUNT,
  MESSAGE_BODY_MAX,
  MESSAGE_FOLDER_ALL,
  MESSAGE_FOLDER_DRAFT,
  MESSAGE_FOLDER_INBOX,
  MESSAGE_FOLDER_SENT,
  MESSAGE_STATUS_DRAFT,
  MESSAGE_STATUS_SENT,
  MESSAGE_SUBJECT_MAX,
  NOTIFICATION_SOURCE_MESSAGE,
  NOTIFICATION_TYPE_MESSAGE_RECEIVED,
} from './messages.constants.js';

@Injectable()
export class MessagesService {
  private readonly logger = new Logger(MessagesService.name);
  constructor(
    @InjectRepository(MessageThread)
    private readonly threadRepository: Repository<MessageThread>,
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    @InjectRepository(MessageAttachment)
    private readonly attachmentRepository: Repository<MessageAttachment>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(UserTenant)
    private readonly userTenantRepository: Repository<UserTenant>,
    @InjectRepository(UserRole)
    private readonly userRoleRepository: Repository<UserRole>,
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
    private readonly uploadService: UploadService,
    private readonly notificationsService: NotificationsService,
  ) {}

  pairIds(a: string, b: string): { userLowId: string; userHighId: string } {
    return a < b
      ? { userLowId: a, userHighId: b }
      : { userLowId: b, userHighId: a };
  }

  normalizeSubject(value: string | null | undefined): string {
    return String(value ?? '').trim();
  }

  threadSubject(value: string | null | undefined): string {
    return this.normalizeSubject(value) || '(No subject)';
  }

  subjectsMatch(
    left: string | null | undefined,
    right: string | null | undefined,
  ): boolean {
    return (
      this.threadSubject(left).toLowerCase() ===
      this.threadSubject(right).toLowerCase()
    );
  }

  normalizeBody(value: string | null | undefined): string {
    return String(value ?? '').trim();
  }

  resolveSendSubject(options: {
    isReply: boolean;
    inputSubject?: string;
    draftSubject?: string;
    threadSubject?: string;
  }): string {
    if (options.isReply) {
      return this.normalizeSubject(options.threadSubject);
    }
    return this.normalizeSubject(
      options.inputSubject ?? options.draftSubject ?? options.threadSubject,
    );
  }

  assertSendableText(subject: string, body: string): void {
    if (!subject) {
      throw new BadRequestException('Subject is required.');
    }
    if (subject.length > MESSAGE_SUBJECT_MAX) {
      throw new BadRequestException('Subject must be at most 200 characters.');
    }
    if (!body) {
      throw new BadRequestException('Message body is required.');
    }
    if (body.length > MESSAGE_BODY_MAX) {
      throw new BadRequestException(
        'Message body must be at most 10000 characters.',
      );
    }
  }

  assertDraftText(subject: string, body: string): void {
    if (subject.length > MESSAGE_SUBJECT_MAX) {
      throw new BadRequestException('Subject must be at most 200 characters.');
    }
    if (body.length > MESSAGE_BODY_MAX) {
      throw new BadRequestException(
        'Message body must be at most 10000 characters.',
      );
    }
  }

  requireSession(user: User): { userId: string; tenantId: string } {
    const tenantId = String(user.activeTenantId ?? '').trim();
    const role = String(user.activeRoleCode ?? '').trim();
    if (!tenantId) {
      throw new BadRequestException(
        'Tenant context is required. Please select active tenant first.',
      );
    }
    if (!role) {
      throw new ForbiddenException(
        'Your account does not have a role in the system.',
      );
    }
    return { userId: user.id, tenantId };
  }

  async userHasRoleOnTenant(userId: string, tenantId: string): Promise<boolean> {
    const count = await this.userRoleRepository.count({
      where: { userId, tenantId },
    });
    return count > 0;
  }

  async userBelongsToTenant(userId: string, tenantId: string): Promise<boolean> {
    const row = await this.userTenantRepository.findOne({
      where: { userId, tenantId },
    });
    return Boolean(row);
  }

  async isSuperadminUser(userId: string): Promise<boolean> {
    const count = await this.userRoleRepository
      .createQueryBuilder('userRole')
      .innerJoin('userRole.role', 'role')
      .where('userRole.userId = :userId', { userId })
      .andWhere('role.code = :code', { code: SUPERADMIN_ROLE_CODE })
      .getCount();
    return count > 0;
  }

  async assertSenderCanMail(
    sender: User,
    tenantId: string,
  ): Promise<void> {
    if (isActiveSuperadmin(sender)) {
      return;
    }
    const belongs = await this.userBelongsToTenant(sender.id, tenantId);
    const hasRole = await this.userHasRoleOnTenant(sender.id, tenantId);
    if (!belongs || !hasRole) {
      throw new ForbiddenException(
        'You cannot send messages in the active tenant.',
      );
    }
  }

  async assertRecipientCanReceive(
    recipientId: string,
    tenantId: string,
    senderId: string,
  ): Promise<User> {
    if (recipientId === senderId) {
      throw new BadRequestException('You cannot send a message to yourself.');
    }
    const recipient = await this.userRepository.findOne({
      where: { id: recipientId },
      relations: ['status'],
    });
    if (!recipient || recipient.deletedAt) {
      throw new NotFoundException('Recipient not found.');
    }
    if (recipient.status?.code !== 'active') {
      throw new BadRequestException('Recipient is not active.');
    }
    if (await this.isSuperadminUser(recipient.id)) {
      throw new BadRequestException('Recipient not found.');
    }
    const belongs = await this.userBelongsToTenant(recipient.id, tenantId);
    const hasRole = await this.userHasRoleOnTenant(recipient.id, tenantId);
    if (!belongs || !hasRole) {
      throw new BadRequestException(
        'Recipient is outside the active tenant.',
      );
    }
    return recipient;
  }

  async canReplyToThread(user: User, thread: MessageThread): Promise<boolean> {
    const tenantId = String(user.activeTenantId ?? '').trim();
    if (!tenantId || tenantId !== thread.tenantId) {
      return false;
    }
    if (!String(user.activeRoleCode ?? '').trim()) {
      return false;
    }
    try {
      await this.assertSenderCanMail(user, tenantId);
      const counterpartId =
        thread.userLowId === user.id ? thread.userHighId : thread.userLowId;
      await this.assertRecipientCanReceive(counterpartId, tenantId, user.id);
      return true;
    } catch {
      return false;
    }
  }

  private async toParty(userId: string): Promise<MessageParty> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    const avatarUrl = user?.avatarUrl
      ? await this.uploadService.resolveStoredUploadUrl(user.avatarUrl)
      : null;
    return {
      id: userId,
      username: user?.username ?? '',
      firstName: user?.firstName ?? null,
      lastName: user?.lastName ?? null,
      fullname: computeUserFullname(user?.firstName, user?.lastName),
      avatarUrl,
    };
  }

  private previewOf(body: string): string {
    const compact = body.replace(/\s+/g, ' ').trim();
    return compact.length > 140 ? `${compact.slice(0, 140)}…` : compact;
  }

  async findRecipientsPaginated(
    viewer: User,
    page = 1,
    limit = 100,
    search?: string,
  ): Promise<MessageRecipientPaginationResponse> {
    const { tenantId } = this.requireSession(viewer);
    const take = Math.min(Math.max(limit, 1), 250);
    const currentPage = Math.max(page, 1);
    const qb = this.userRepository
      .createQueryBuilder('recipient')
      .innerJoin('recipient.status', 'status')
      .where('recipient.deletedAt IS NULL')
      .andWhere('status.code = :active', { active: 'active' })
      .andWhere('recipient.id <> :viewerId', { viewerId: viewer.id })
      .andWhere(
        `EXISTS (
          SELECT 1 FROM "user_tenants" ut
          WHERE ut."userId" = recipient.id AND ut."tenantId" = :tenantId
        )`,
        { tenantId },
      )
      .andWhere(
        `EXISTS (
          SELECT 1 FROM "user_roles" ur
          WHERE ur."userId" = recipient.id AND ur."tenantId" = :tenantId
        )`,
        { tenantId },
      )
      .andWhere(
        `recipient.id NOT IN (
          SELECT ur2."userId" FROM "user_roles" ur2
          INNER JOIN "roles" r ON r."id" = ur2."roleId"
          WHERE r."code" = :superadmin
        )`,
        { superadmin: SUPERADMIN_ROLE_CODE },
      );
    const term = String(search ?? '').trim();
    if (term) {
      qb.andWhere(
        `(recipient.username ILIKE :search OR recipient.email ILIKE :search OR recipient.firstName ILIKE :search OR recipient.lastName ILIKE :search OR TRIM(CONCAT(COALESCE(recipient.firstName, ''), ' ', COALESCE(recipient.lastName, ''))) ILIKE :search)`,
        { search: `%${term}%` },
      );
    }
    qb.orderBy('recipient.firstName', 'ASC')
      .addOrderBy('recipient.lastName', 'ASC')
      .addOrderBy('recipient.username', 'ASC');
    const total = await qb.getCount();
    const rows = await qb
      .skip((currentPage - 1) * take)
      .take(take)
      .getMany();
    const data: MessageParty[] = [];
    for (const row of rows) {
      data.push({
        id: row.id,
        username: row.username,
        firstName: row.firstName,
        lastName: row.lastName,
        fullname: computeUserFullname(row.firstName, row.lastName),
        avatarUrl: row.avatarUrl
          ? await this.uploadService.resolveStoredUploadUrl(row.avatarUrl)
          : null,
      });
    }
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

  async findThreadsPaginated(
    viewer: User,
    page = 1,
    limit = 10,
    search?: string,
    folder = MESSAGE_FOLDER_INBOX,
  ): Promise<MessageThreadPaginationResponse> {
    this.requireSession(viewer);
    const take = Math.min(Math.max(limit, 1), 250);
    const currentPage = Math.max(page, 1);
    const qb = this.threadRepository.createQueryBuilder('thread');
    if (folder === MESSAGE_FOLDER_DRAFT) {
      qb.where(
        `EXISTS (
          SELECT 1 FROM "messages" m
          WHERE m."threadId" = thread.id
            AND m."senderId" = :viewerId
            AND m."status" = :draft
        )`,
        { viewerId: viewer.id, draft: MESSAGE_STATUS_DRAFT },
      );
    } else if (folder === MESSAGE_FOLDER_SENT) {
      qb.where(
        `EXISTS (
          SELECT 1 FROM "messages" m
          WHERE m."threadId" = thread.id
            AND m."senderId" = :viewerId
            AND m."status" = :sent
        )`,
        { viewerId: viewer.id, sent: MESSAGE_STATUS_SENT },
      );
    } else if (folder === MESSAGE_FOLDER_ALL) {
      qb.where(
        `EXISTS (
          SELECT 1 FROM "messages" m
          WHERE m."threadId" = thread.id
            AND m."status" = :sent
            AND (m."senderId" = :viewerId OR m."recipientId" = :viewerId)
        )`,
        { viewerId: viewer.id, sent: MESSAGE_STATUS_SENT },
      );
    } else {
      qb.where(
        `EXISTS (
          SELECT 1 FROM "messages" m
          WHERE m."threadId" = thread.id
            AND m."recipientId" = :viewerId
            AND m."status" = :sent
        )`,
        { viewerId: viewer.id, sent: MESSAGE_STATUS_SENT },
      );
    }
    const term = String(search ?? '').trim();
    if (term) {
      qb.andWhere(
        `(thread.subject ILIKE :search OR EXISTS (
          SELECT 1 FROM "users" counterpart
          WHERE counterpart.id = CASE
            WHEN thread."userLowId" = :viewerId THEN thread."userHighId"
            ELSE thread."userLowId"
          END
          AND (
            counterpart.username ILIKE :search
            OR counterpart."firstName" ILIKE :search
            OR counterpart."lastName" ILIKE :search
            OR TRIM(CONCAT(COALESCE(counterpart."firstName", ''), ' ', COALESCE(counterpart."lastName", ''))) ILIKE :search
          )
        ))`,
        { search: `%${term}%`, viewerId: viewer.id },
      );
    }
    qb.orderBy('thread.updatedAt', 'DESC');
    const total = await qb.getCount();
    const threads = await qb
      .skip((currentPage - 1) * take)
      .take(take)
      .getMany();
    const data: MessageThreadPaginationResponse['data'] = [];
    for (const thread of threads) {
      data.push(await this.toThreadListItem(viewer, thread, folder));
    }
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

  private async toThreadListItem(
    viewer: User,
    thread: MessageThread,
    folder: string,
  ) {
    const counterpartId =
      thread.userLowId === viewer.id ? thread.userHighId : thread.userLowId;
    const tenant = await this.tenantRepository.findOne({
      where: { id: thread.tenantId },
    });
    const last = await this.messageRepository.findOne({
      where:
        folder === MESSAGE_FOLDER_DRAFT
          ? {
              threadId: thread.id,
              senderId: viewer.id,
              status: MESSAGE_STATUS_DRAFT,
            }
          : { threadId: thread.id, status: MESSAGE_STATUS_SENT },
      order: { createdAt: 'DESC' },
    });
    const unreadCount = await this.messageRepository.count({
      where: {
        threadId: thread.id,
        recipientId: viewer.id,
        status: MESSAGE_STATUS_SENT,
        readAt: IsNull(),
      },
    });
    const draft = await this.messageRepository.findOne({
      where: {
        threadId: thread.id,
        senderId: viewer.id,
        status: MESSAGE_STATUS_DRAFT,
      },
    });
    return {
      id: thread.id,
      tenantId: thread.tenantId,
      tenantCode: tenant?.code ?? null,
      tenantName: tenant?.name ?? null,
      subject: thread.subject,
      counterpart: await this.toParty(counterpartId),
      preview: last ? this.previewOf(last.body || last.subject) : null,
      unreadCount,
      canReply: await this.canReplyToThread(viewer, thread),
      draftId: draft?.id ?? null,
      updatedAt: thread.updatedAt,
    };
  }

  async findThread(viewer: User, threadId: string): Promise<MessageThreadDetail> {
    this.requireSession(viewer);
    const thread = await this.threadRepository.findOne({
      where: { id: threadId },
    });
    if (!thread) {
      throw new NotFoundException('Message thread not found.');
    }
    if (thread.userLowId !== viewer.id && thread.userHighId !== viewer.id) {
      throw new NotFoundException('Message thread not found.');
    }
    const rows = await this.messageRepository.find({
      where: { threadId: thread.id },
      order: { createdAt: 'ASC' },
    });
    const visible = rows.filter((row) => {
      if (row.status === MESSAGE_STATUS_SENT) {
        return row.senderId === viewer.id || row.recipientId === viewer.id;
      }
      return row.senderId === viewer.id;
    });
    if (visible.length === 0) {
      throw new NotFoundException('Message thread not found.');
    }
    const tenant = await this.tenantRepository.findOne({
      where: { id: thread.tenantId },
    });
    const counterpartId =
      thread.userLowId === viewer.id ? thread.userHighId : thread.userLowId;
    const messages: MessageDetail[] = [];
    for (const row of visible) {
      messages.push(await this.toMessageDetail(row));
    }
    return {
      id: thread.id,
      tenantId: thread.tenantId,
      tenantCode: tenant?.code ?? null,
      tenantName: tenant?.name ?? null,
      subject: thread.subject,
      counterpart: await this.toParty(counterpartId),
      canReply: await this.canReplyToThread(viewer, thread),
      messages,
    };
  }

  async markAsRead(viewer: User, messageId: string): Promise<MessageDetail> {
    this.requireSession(viewer);
    const row = await this.messageRepository.findOne({
      where: { id: messageId },
    });
    if (
      !row ||
      row.status !== MESSAGE_STATUS_SENT ||
      row.recipientId !== viewer.id
    ) {
      throw new NotFoundException('Message not found.');
    }
    if (!row.readAt) {
      row.readAt = new Date();
      await this.messageRepository.save(row);
      await this.notificationsService.markReadBySource(
        viewer.id,
        NOTIFICATION_SOURCE_MESSAGE,
        row.id,
      );
    }
    return this.toMessageDetail(row);
  }

  private async toMessageDetail(row: Message): Promise<MessageDetail> {
    const attachments = await this.attachmentRepository.find({
      where: { messageId: row.id },
      order: { createdAt: 'ASC' },
    });
    const resolved: MessageAttachment[] = [];
    for (const attachment of attachments) {
      resolved.push({
        ...attachment,
        url: await this.uploadService.resolveStoredUploadUrl(
          attachment.storageUrl,
        ),
      });
    }
    return {
      ...row,
      sender: await this.toParty(row.senderId),
      recipient: await this.toParty(row.recipientId),
      attachments: resolved,
    };
  }

  private async resolveUploads(
    uploads?: Promise<FileUpload>[],
  ): Promise<FileUpload[]> {
    if (!uploads?.length) {
      return [];
    }
    if (uploads.length > MESSAGE_ATTACHMENT_MAX_COUNT) {
      throw new BadRequestException('A message can have at most 10 attachments.');
    }
    return Promise.all(uploads);
  }

  private async storeAttachments(
    messageId: string,
    threadId: string,
    files: FileUpload[],
  ): Promise<void> {
    const existing = await this.attachmentRepository.count({
      where: { messageId },
    });
    if (existing + files.length > MESSAGE_ATTACHMENT_MAX_COUNT) {
      throw new BadRequestException('A message can have at most 10 attachments.');
    }
    const stored: string[] = [];
    try {
      for (const file of files) {
        const saved = await this.uploadService.saveMessageAttachmentFromUpload(
          file,
          threadId,
        );
        stored.push(saved.storageUrl);
        await this.attachmentRepository.save(
          this.attachmentRepository.create({
            messageId,
            fileName: saved.fileName,
            mimeType: saved.mime,
            sizeBytes: saved.sizeBytes,
            storageUrl: saved.storageUrl,
          }),
        );
      }
    } catch (error) {
      for (const url of stored) {
        await this.uploadService.deleteStoredUploadByUrl(url);
      }
      throw error;
    }
  }

  private async saveMessageInThread(message: Message, previousThreadId: string | null): Promise<Message> {
    if (!previousThreadId || previousThreadId === message.threadId) return this.messageRepository.save(message);
    const attachments = await this.attachmentRepository.find({ where: { messageId: message.id } });
    const copies: Array<{ id: string; oldUrl: string; newUrl: string }> = [];
    let committed = false;
    try {
      for (const attachment of attachments) {
        const newUrl = await this.uploadService.copyMessageAttachmentToThread(attachment.storageUrl, message.threadId, attachment.mimeType);
        copies.push({ id: attachment.id, oldUrl: attachment.storageUrl, newUrl });
      }
      const saved = await this.messageRepository.manager.transaction(async (manager) => {
        const messages = manager.getRepository(Message);
        const files = manager.getRepository(MessageAttachment);
        const locked = await messages.findOne({ where: { id: message.id }, lock: { mode: 'pessimistic_write' } });
        if (!locked || locked.threadId !== previousThreadId) throw new BadRequestException('Draft changed. Please reload and try again.');
        const current = await files.find({ where: { messageId: message.id } });
        if (current.length !== attachments.length || current.some((item) => !copies.some((copy) => copy.id === item.id && copy.oldUrl === item.storageUrl))) throw new BadRequestException('Draft attachments changed. Please reload and try again.');
        const result = await messages.save(message);
        for (const copy of copies) await files.update({ id: copy.id, storageUrl: copy.oldUrl }, { storageUrl: copy.newUrl });
        return result;
      });
      committed = true;
      return saved;
    } finally {
      for (const copy of copies) {
        try {
          if (committed && await this.attachmentRepository.count({ where: { storageUrl: copy.oldUrl } })) continue;
          await this.uploadService.deleteStoredUploadByUrl(committed ? copy.oldUrl : copy.newUrl);
        }
        catch (error) { this.logger.warn(`Attachment cleanup failed: ${error instanceof Error ? error.message : String(error)}`); }
      }
    }
  }

  private async getOrCreateThread(
    tenantId: string,
    senderId: string,
    recipientId: string,
    subject: string,
  ): Promise<MessageThread> {
    const pair = this.pairIds(senderId, recipientId);
    const storedSubject = this.threadSubject(subject);
    const existing = await this.threadRepository
      .createQueryBuilder('thread')
      .where('thread.tenantId = :tenantId', { tenantId })
      .andWhere('thread.userLowId = :userLowId', { userLowId: pair.userLowId })
      .andWhere('thread.userHighId = :userHighId', {
        userHighId: pair.userHighId,
      })
      .andWhere('LOWER(thread.subject) = LOWER(:subject)', {
        subject: storedSubject,
      })
      .orderBy('thread.createdAt', 'ASC')
      .getOne();
    if (existing) {
      return existing;
    }
    return this.threadRepository.save(
      this.threadRepository.create({
        tenantId,
        ...pair,
        subject: storedSubject,
      }),
    );
  }

  private async deleteThreadIfEmpty(threadId: string): Promise<void> {
    const remaining = await this.messageRepository.count({
      where: { threadId },
    });
    if (remaining === 0) {
      await this.threadRepository.delete({ id: threadId });
    }
  }

  async saveDraft(
    viewer: User,
    input: {
      id?: string;
      recipientId: string;
      subject: string;
      body: string;
      attachments?: Promise<FileUpload>[];
    },
  ): Promise<MessageDetail> {
    const { tenantId } = this.requireSession(viewer);
    await this.assertSenderCanMail(viewer, tenantId);
    await this.assertRecipientCanReceive(input.recipientId, tenantId, viewer.id);
    const subject = this.normalizeSubject(input.subject);
    const body = this.normalizeBody(input.body);
    this.assertDraftText(subject, body);
    const files = await this.resolveUploads(input.attachments);

    let draft: Message | null = null;
    if (input.id) {
      draft = await this.messageRepository.findOne({
        where: { id: input.id, senderId: viewer.id, status: MESSAGE_STATUS_DRAFT },
      });
      if (!draft) {
        throw new NotFoundException('Draft not found.');
      }
      if (draft.tenantId !== tenantId) {
        throw new BadRequestException(
          'Switch to the draft tenant before updating this draft.',
        );
      }
    }

    const previousThreadId = draft?.threadId ?? null;
    const thread = await this.getOrCreateThread(
      tenantId,
      viewer.id,
      input.recipientId,
      subject,
    );
    if (!draft) {
      const existingDraft = await this.messageRepository.findOne({
        where: {
          threadId: thread.id,
          senderId: viewer.id,
          status: MESSAGE_STATUS_DRAFT,
        },
      });
      draft = existingDraft;
    } else {
      const otherDraft = await this.messageRepository.findOne({
        where: {
          threadId: thread.id,
          senderId: viewer.id,
          status: MESSAGE_STATUS_DRAFT,
        },
      });
      if (otherDraft && otherDraft.id !== draft.id) {
        throw new BadRequestException(
          'A draft for this recipient and subject already exists.',
        );
      }
    }
    if (draft) {
      draft.recipientId = input.recipientId;
      draft.subject = this.threadSubject(subject);
      draft.body = body;
      draft.threadId = thread.id;
      draft = await this.saveMessageInThread(draft, previousThreadId);
    } else {
      draft = await this.messageRepository.save(
        this.messageRepository.create({
          threadId: thread.id,
          tenantId,
          senderId: viewer.id,
          recipientId: input.recipientId,
          subject: this.threadSubject(subject),
          body,
          status: MESSAGE_STATUS_DRAFT,
          readAt: null,
          sentAt: null,
        }),
      );
    }
    await this.storeAttachments(draft.id, thread.id, files);
    thread.updatedAt = new Date();
    await this.threadRepository.save(thread);
    if (previousThreadId && previousThreadId !== thread.id) {
      await this.deleteThreadIfEmpty(previousThreadId);
    }
    return this.toMessageDetail(draft);
  }

  async send(
    viewer: User,
    input: {
      draftId?: string;
      threadId?: string;
      recipientId?: string;
      subject?: string;
      body?: string;
      attachments?: Promise<FileUpload>[];
    },
  ): Promise<MessageDetail> {
    const { tenantId } = this.requireSession(viewer);
    await this.assertSenderCanMail(viewer, tenantId);
    const files = await this.resolveUploads(input.attachments);

    let draft: Message | null = null;
    if (input.draftId) {
      draft = await this.messageRepository.findOne({
        where: {
          id: input.draftId,
          senderId: viewer.id,
          status: MESSAGE_STATUS_DRAFT,
        },
      });
      if (!draft) {
        throw new NotFoundException('Draft not found.');
      }
    }

    let thread: MessageThread | null = null;
    let previousThreadId: string | null = draft?.threadId ?? null;
    if (draft && draft.tenantId !== tenantId) throw new BadRequestException('Switch to the draft tenant before updating this draft.');
    if (input.threadId) {
      thread = await this.threadRepository.findOne({
        where: { id: input.threadId },
      });
      if (
        !thread ||
        (thread.userLowId !== viewer.id && thread.userHighId !== viewer.id)
      ) {
        throw new NotFoundException('Message thread not found.');
      }
    } else if (draft) {
      previousThreadId = draft.threadId;
      thread = await this.threadRepository.findOne({
        where: { id: draft.threadId },
      });
    }

    if (thread && thread.tenantId !== tenantId) {
      throw new BadRequestException(
        input.threadId
          ? 'Switch to the thread tenant before sending a reply.'
          : 'Switch to the draft tenant before updating this draft.',
      );
    }

    const recipientId =
      input.recipientId ||
      draft?.recipientId ||
      (thread
        ? thread.userLowId === viewer.id
          ? thread.userHighId
          : thread.userLowId
        : '');
    if (!recipientId) {
      throw new BadRequestException('Recipient is required.');
    }
    await this.assertRecipientCanReceive(recipientId, tenantId, viewer.id);

    const isReply = Boolean(input.threadId);
    const subject = this.resolveSendSubject({
      isReply,
      inputSubject: input.subject,
      draftSubject: draft?.subject,
      threadSubject: thread?.subject,
    });
    const body = this.normalizeBody(input.body ?? draft?.body);
    this.assertSendableText(subject === '(No subject)' ? '' : subject, body);

    if (!isReply) {
      thread = await this.getOrCreateThread(
        tenantId,
        viewer.id,
        recipientId,
        subject,
      );
    }
    if (!thread) {
      throw new NotFoundException('Message thread not found.');
    }

    const now = new Date();
    let message: Message;
    if (draft) {
      draft.recipientId = recipientId;
      draft.subject = subject;
      draft.body = body;
      draft.status = MESSAGE_STATUS_SENT;
      draft.sentAt = now;
      draft.tenantId = tenantId;
      draft.threadId = thread.id;
      message = await this.saveMessageInThread(draft, previousThreadId);
    } else {
      message = await this.messageRepository.save(
        this.messageRepository.create({
          threadId: thread.id,
          tenantId,
          senderId: viewer.id,
          recipientId,
          subject,
          body,
          status: MESSAGE_STATUS_SENT,
          readAt: null,
          sentAt: now,
        }),
      );
    }
    await this.storeAttachments(message.id, thread.id, files);
    thread.updatedAt = now;
    await this.threadRepository.save(thread);
    if (previousThreadId && previousThreadId !== thread.id) {
      await this.deleteThreadIfEmpty(previousThreadId);
    }

    const senderParty = await this.toParty(viewer.id);
    const senderLabel =
      senderParty.fullname || senderParty.username || 'A colleague';
    await this.notificationsService.create({
      userId: recipientId,
      type: NOTIFICATION_TYPE_MESSAGE_RECEIVED,
      title: senderLabel,
      body: subject,
      sourceType: NOTIFICATION_SOURCE_MESSAGE,
      sourceId: message.id,
      tenantId,
      actionPath: `/messages?thread=${thread.id}&message=${message.id}`,
    });
    return this.toMessageDetail(message);
  }

  async deleteDraft(viewer: User, draftId: string): Promise<boolean> {
    this.requireSession(viewer);
    const draft = await this.messageRepository.findOne({
      where: {
        id: draftId,
        senderId: viewer.id,
        status: MESSAGE_STATUS_DRAFT,
      },
    });
    if (!draft) {
      throw new NotFoundException('Draft not found.');
    }
    const attachments = await this.attachmentRepository.find({
      where: { messageId: draft.id },
    });
    await this.messageRepository.delete({ id: draft.id });
    for (const attachment of attachments) {
      await this.uploadService.deleteStoredUploadByUrl(attachment.storageUrl);
    }
    await this.notificationsService.deleteBySource(
      NOTIFICATION_SOURCE_MESSAGE,
      draft.id,
    );
    await this.deleteThreadIfEmpty(draft.threadId);
    return true;
  }

  async deleteDraftAttachment(
    viewer: User,
    attachmentId: string,
  ): Promise<boolean> {
    this.requireSession(viewer);
    const attachment = await this.attachmentRepository.findOne({
      where: { id: attachmentId },
    });
    if (!attachment) {
      throw new NotFoundException('Attachment not found.');
    }
    const draft = await this.messageRepository.findOne({
      where: {
        id: attachment.messageId,
        senderId: viewer.id,
        status: MESSAGE_STATUS_DRAFT,
      },
    });
    if (!draft) {
      throw new NotFoundException('Draft not found.');
    }
    await this.attachmentRepository.delete({ id: attachment.id });
    await this.uploadService.deleteStoredUploadByUrl(attachment.storageUrl);
    return true;
  }
}
