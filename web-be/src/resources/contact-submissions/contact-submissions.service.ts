import { normalizePagination } from '../../common/pagination/pagination.js';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { FileUpload } from 'graphql-upload-ts';
import { IsNull, Repository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { ContactSubmission } from './entities/contact-submission.entity.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { User } from '../users/entities/user.entity.js';
import {
  ContactSubmissionCreateInput,
  ContactSubmissionPaginationInput,
  ContactSubmissionReplyInput,
} from './dto/index.js';
import {
  CONTACT_SUBMISSION_EMAIL_MAX,
  CONTACT_SUBMISSION_MESSAGE_MAX,
  CONTACT_SUBMISSION_NAME_MAX,
  CONTACT_SUBMISSION_SUBJECT_MAX,
} from './contact-submissions.constants.js';
import {
  CONTACT_REPLY_QUEUE,
  type ContactReplyJobData,
} from './contact-reply.constants.js';
import { UploadService } from '../../storage/upload.service.js';
import { EmailService } from '../email/email.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import {
  NOTIFICATION_SOURCE_CONTACT_SUBMISSION,
  NOTIFICATION_TYPE_CONTACT_RECEIVED,
} from '../notifications/notifications.constants.js';
import {
  activeRolePermissionCodes,
  isActiveSuperadmin,
} from '../auth/session-access.js';

@Injectable()
export class ContactSubmissionsService {
  constructor(
    @InjectRepository(ContactSubmission)
    private readonly submissionRepository: Repository<ContactSubmission>,
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
    private readonly uploadService: UploadService,
    @InjectQueue(CONTACT_REPLY_QUEUE)
    private readonly replyQueue: Queue<ContactReplyJobData>,
    private readonly notificationsService: NotificationsService,
  ) {}

  private assertPermission(user: User, code: string): void {
    if (isActiveSuperadmin(user)) return;
    if (!activeRolePermissionCodes(user).has(code)) {
      throw new ForbiddenException(
        `Insufficient permissions. Required permissions: ${code}`,
      );
    }
  }

  private async resolveTenantId(tenantCode: string): Promise<string> {
    const tenant = await this.tenantRepository.findOne({
      where: { code: String(tenantCode || '').trim(), deletedAt: IsNull() },
    });
    if (!tenant) {
      throw new BadRequestException('Unable to submit this form at the moment.');
    }
    return tenant.id;
  }

  private normalizeEmail(value: string): string {
    return String(value || '').trim().toLowerCase();
  }

  private normalizeText(
    value: string,
    max: number,
    label: string,
    required = true,
  ): string {
    const text = String(value || '').trim();
    if (required && !text) {
      throw new BadRequestException(`${label} is required.`);
    }
    if (text.length > max) {
      throw new BadRequestException(`${label} is too long.`);
    }
    return text;
  }

  async createFromPublic(
    input: ContactSubmissionCreateInput,
    file?: FileUpload | null,
  ): Promise<ContactSubmission> {
    if (String(input.companyWebsite || '').trim()) {
      throw new BadRequestException('Unable to submit this form at the moment.');
    }
    const tenantId = await this.resolveTenantId(input.tenantCode);
    const submitterName = this.normalizeText(
      input.submitterName,
      CONTACT_SUBMISSION_NAME_MAX,
      'Name',
    );
    const submitterEmail = this.normalizeText(
      input.submitterEmail,
      CONTACT_SUBMISSION_EMAIL_MAX,
      'Email',
    );
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(submitterEmail)) {
      throw new BadRequestException('Email is not valid.');
    }
    const subject = this.normalizeText(
      input.subject,
      CONTACT_SUBMISSION_SUBJECT_MAX,
      'Subject',
    );
    const message = this.normalizeText(
      input.message,
      CONTACT_SUBMISSION_MESSAGE_MAX,
      'Message',
    );

    const id = randomUUID();
    let attachmentStoredValue: string | null = null;
    let attachmentFileName: string | null = null;
    let attachmentMimeType: string | null = null;
    let attachmentSizeBytes: number | null = null;

    if (file) {
      const saved = await this.uploadService.saveContactSubmissionAttachmentFromUpload(
        file,
        id,
      );
      attachmentStoredValue = saved.storageUrl;
      attachmentFileName = saved.fileName;
      attachmentMimeType = saved.mime;
      attachmentSizeBytes = saved.sizeBytes;
    }

    const row = this.submissionRepository.create({
      id,
      tenantId,
      submitterName,
      submitterEmail,
      subject,
      message,
      attachmentStoredValue,
      attachmentFileName,
      attachmentMimeType,
      attachmentSizeBytes,
    });
    try {
      return await this.submissionRepository.manager.transaction(
        async (manager) => {
          const saved = await manager.save(row);
          await this.notificationsService.createForPermissionRecipients(manager, {
            tenantId,
            permissionCode: 'contact_submissions.read',
            type: NOTIFICATION_TYPE_CONTACT_RECEIVED,
            title: submitterName,
            body: subject,
            sourceType: NOTIFICATION_SOURCE_CONTACT_SUBMISSION,
            sourceId: saved.id,
            actionPath: `/contact-submissions/${saved.id}`,
          });
          return saved;
        },
      );
    } catch (error) {
      if (attachmentStoredValue) {
        await this.uploadService.deleteStoredUploadByUrl(attachmentStoredValue);
      }
      throw error;
    }
  }

  async findAllPaginated(
    user: User,
    input?: ContactSubmissionPaginationInput,
  ) {
    this.assertPermission(user, 'contact_submissions.read');
    const tenantId = user.activeTenantId;
    if (!tenantId) {
      throw new ForbiddenException('Active tenant is required.');
    }
    const { page, limit } = normalizePagination(input?.page, input?.limit);
    const qb = this.submissionRepository
      .createQueryBuilder('submission')
      .where('submission.tenantId = :tenantId', { tenantId });
    const search = String(input?.search || '').trim();
    if (search) {
      qb.andWhere(
        `(submission.submitterName ILIKE :search OR submission.submitterEmail ILIKE :search OR submission.subject ILIKE :search)`,
        { search: `%${search}%` },
      );
    }
    const total = await qb.getCount();
    const data = await qb
      .orderBy('submission.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();
    for (const row of data) {
      row.attachmentDownloadUrl = row.attachmentStoredValue
        ? await this.uploadService.resolveStoredUploadUrl(row.attachmentStoredValue)
        : null;
    }
    const totalPages = Math.ceil(total / limit);
    return {
      data,
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    };
  }

  async findOne(user: User, id: string): Promise<ContactSubmission | null> {
    this.assertPermission(user, 'contact_submissions.read');
    const tenantId = user.activeTenantId;
    if (!tenantId) return null;
    const row = await this.submissionRepository.findOne({
      where: { id, tenantId },
    });
    if (!row) return null;
    row.attachmentDownloadUrl = row.attachmentStoredValue
      ? await this.uploadService.resolveStoredUploadUrl(row.attachmentStoredValue)
      : null;
    await this.notificationsService.markReadBySource(
      user.id,
      NOTIFICATION_SOURCE_CONTACT_SUBMISSION,
      row.id,
    );
    return row;
  }

  async remove(user: User, id: string): Promise<boolean> {
    this.assertPermission(user, 'contact_submissions.delete');
    const tenantId = user.activeTenantId;
    if (!tenantId) return false;
    const row = await this.submissionRepository.findOne({
      where: { id, tenantId },
    });
    if (!row) return false;
    if (row.attachmentStoredValue) {
      await this.uploadService.deleteStoredUploadByUrl(row.attachmentStoredValue);
    }
    await this.submissionRepository.manager.transaction(async (manager) => {
      await manager.delete(ContactSubmission, { id, tenantId });
      await this.notificationsService.deleteBySource(
        NOTIFICATION_SOURCE_CONTACT_SUBMISSION,
        id,
        manager,
      );
    });
    return true;
  }

  async reply(
    user: User,
    input: ContactSubmissionReplyInput,
  ): Promise<ContactSubmission> {
    this.assertPermission(user, 'contact_submissions.reply');
    const tenantId = user.activeTenantId;
    if (!tenantId) {
      throw new ForbiddenException('Active tenant is required.');
    }
    const replyBody = this.normalizeText(
      input.replyBody,
      CONTACT_SUBMISSION_MESSAGE_MAX,
      'Reply',
    );
    const row = await this.submissionRepository.findOne({
      where: { id: input.id, tenantId },
    });
    if (!row) throw new NotFoundException('Contact submission was not found.');

    await this.submissionRepository.update(row.id, {
      repliedAt: new Date(),
      repliedByUserId: user.id,
      replyBody,
      replyEmailStatus: 'queued',
      replyEmailError: null,
    });

    await this.replyQueue.add(
      `Contact reply to ${row.submitterEmail}`,
      {
        submissionId: row.id,
        repliedByUserId: user.id,
        replyBody,
      },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5_000 },
        removeOnComplete: 100,
        removeOnFail: 100,
      },
    );

    const updated = await this.submissionRepository.findOne({
      where: { id: row.id },
    });
    if (!updated) throw new NotFoundException('Contact submission was not found.');
    updated.attachmentDownloadUrl = updated.attachmentStoredValue
      ? await this.uploadService.resolveStoredUploadUrl(updated.attachmentStoredValue)
      : null;
    return updated;
  }

  async deliverReplyEmail(
    data: ContactReplyJobData,
    emailService: EmailService,
  ): Promise<void> {
    const row = await this.submissionRepository.findOne({
      where: { id: data.submissionId },
    });
    if (!row) return;
    const subject = `Re: ${row.subject}`;
    try {
      await emailService.sendPlainTransactionalMessage({
        to: row.submitterEmail,
        subject,
        heading: subject,
        message: data.replyBody,
        recipientName: row.submitterName,
      });
      await this.submissionRepository.update(row.id, {
        replyEmailStatus: 'sent',
        replyEmailError: null,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      await this.submissionRepository.update(row.id, {
        replyEmailStatus: 'failed',
        replyEmailError: message.slice(0, 500),
      });
      throw error;
    }
  }
}