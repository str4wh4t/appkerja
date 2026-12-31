import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue, QueueEvents } from 'bullmq';
import { Tenant } from './entities/tenant.entity.js';
import { User } from '../users/entities/user.entity.js';
import { BlogCategory } from '../blogs/blog-categories/entities/blog-category.entity.js';
import { assertNoForeignKeyViolation } from '../../common/assert-no-foreign-key-violation.js';
import { normalizeSocialHandle, socialHandleUrl, type SocialPlatform } from '../../common/social-profile.js';
import type { PublicTenantBranding } from './dto/public-tenant-branding.type.js';
import {
  PublicSocialPlatform,
  type PublicTenantSocialProfile,
} from './dto/public-tenant-social-profile.type.js';
import { UploadService } from '../../storage/upload.service.js';
import type { FileUpload } from 'graphql-upload-ts';
import { TENANT_BRAND_LOGO_QUEUE, type TenantBrandLogoGenerateJobData } from './tenant-brand-logo.constants.js';

const TENANT_USER_RELATIONS = ['memberships', 'memberships.user'] as const;

@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
    private readonly uploadService: UploadService,
    @InjectQueue(TENANT_BRAND_LOGO_QUEUE)
    private readonly brandLogoQueue: Queue<TenantBrandLogoGenerateJobData>,
  ) {}

  private attachMemberUsers(tenant: Tenant): Tenant {
    tenant.users = (tenant.memberships ?? [])
      .map((row) => row.user)
      .filter((user): user is User => Boolean(user));
    return tenant;
  }

  async findAll(isDeleted = false): Promise<Tenant[]> {
    if (isDeleted) {
      return this.tenantRepository
        .createQueryBuilder('tenant')
        .withDeleted()
        .leftJoinAndSelect('tenant.memberships', 'memberships')
        .leftJoinAndSelect('memberships.user', 'tenantUsers')
        .where('tenant.deletedAt IS NOT NULL')
        .orderBy('tenant.name', 'ASC')
        .getMany()
        .then((rows) => rows.map((row) => this.attachMemberUsers(row)));
    }
    const rows = await this.tenantRepository.find({
      where: { deletedAt: IsNull() },
      order: { name: 'ASC' },
      relations: [...TENANT_USER_RELATIONS],
    });
    return rows.map((row) => this.attachMemberUsers(row));
  }

  async findOne(id: string, isDeleted = false): Promise<Tenant | null> {
    const tenant = await this.tenantRepository.findOne({
      where: {
        id,
        deletedAt: isDeleted ? Not(IsNull()) : IsNull(),
      },
      relations: [...TENANT_USER_RELATIONS],
      ...(isDeleted ? { withDeleted: true } : {}),
    });
    return tenant ? this.attachMemberUsers(tenant) : null;
  }

  async findByCode(code: string, isDeleted = false): Promise<Tenant | null> {
    const tenant = await this.tenantRepository.findOne({
      where: {
        code,
        deletedAt: isDeleted ? Not(IsNull()) : IsNull(),
      },
      relations: [...TENANT_USER_RELATIONS],
      ...(isDeleted ? { withDeleted: true } : {}),
    });
    return tenant ? this.attachMemberUsers(tenant) : null;
  }

  async findPublicBranding(code: string): Promise<PublicTenantBranding | null> {
    const tenant = await this.tenantRepository.findOne({
      where: { code: String(code || '').trim(), deletedAt: IsNull() },
    });
    if (!tenant) return null;
    const socialProfileCandidates = [
      {
        platform: PublicSocialPlatform.Instagram,
        url: socialHandleUrl('instagram', tenant.siteInstagramHandle),
      },
      {
        platform: PublicSocialPlatform.X,
        url: socialHandleUrl('x', tenant.siteXHandle),
      },
      {
        platform: PublicSocialPlatform.Facebook,
        url: socialHandleUrl('facebook', tenant.siteFacebookHandle),
      },
      {
        platform: PublicSocialPlatform.YouTube,
        url: socialHandleUrl('youtube', tenant.siteYouTubeHandle),
      },
      {
        platform: PublicSocialPlatform.TikTok,
        url: socialHandleUrl('tiktok', tenant.siteTikTokHandle),
      },
    ].filter(
      (profile): profile is { platform: PublicSocialPlatform; url: string } =>
        Boolean(profile.url),
    );
    const socialProfiles: PublicTenantSocialProfile[] = socialProfileCandidates;
    return {
      tenantCode: tenant.code,
      siteName: tenant.siteName?.trim() || tenant.name,
      siteDescription: tenant.siteDescription?.trim() || null,
      logoUrl: tenant.logoUrl,
      faviconRenditions: tenant.faviconRenditions ?? [],
      logoHorizontalUrl: tenant.logoHorizontalUrl,
      logoHorizontalRenditions: tenant.logoHorizontalRenditions ?? [],
      socialProfiles,
      publicContactPhone: tenant.publicContactPhone?.trim() || null,
      publicContactEmail: tenant.publicContactEmail?.trim() || null,
      publicContactAddress: tenant.publicContactAddress?.trim() || null,
    };
  }

  async create(data: Partial<Tenant>): Promise<Tenant> {
    this.normalizeBranding(data);
    return this.tenantRepository.manager.transaction(async (manager) => {
      const tenantRepository = manager.getRepository(Tenant);
      const tenant = await tenantRepository.save(tenantRepository.create(data));
      const categories = manager.getRepository(BlogCategory);
      await categories.save(
        categories.create({
          tenantId: tenant.id,
          name: 'Articles',
          slug: 'articles',
          parentId: null,
          isDefault: true,
          description: null,
        }),
      );
      return tenant;
    });
  }

  async update(id: string, data: Partial<Tenant>): Promise<Tenant | null> {
    const tenant = await this.tenantRepository.findOne({
      where: { id },
      withDeleted: true,
    });
    if (!tenant) {
      throw new NotFoundException('Tenant not found.');
    }
    if (data.code !== undefined && data.code !== tenant.code) {
      throw new BadRequestException('Tenant code cannot be changed after creation.');
    }
    this.normalizeBranding(data);
    await this.tenantRepository.update(id, data);
    return this.findOne(id, false);
  }

  private normalizeBranding(data: Partial<Tenant>): void {
    for (const key of [
      'siteName',
      'siteDescription',
      'logoUrl',
      'publicContactPhone',
      'publicContactEmail',
      'publicContactAddress',
    ] as const) {
      if (data[key] !== undefined) data[key] = String(data[key] ?? '').trim() || null;
    }
    const socialFields: Array<{ field: keyof Tenant; platform: SocialPlatform }> = [
      { field: 'siteInstagramHandle', platform: 'instagram' },
      { field: 'siteXHandle', platform: 'x' },
      { field: 'siteFacebookHandle', platform: 'facebook' },
      { field: 'siteYouTubeHandle', platform: 'youtube' },
      { field: 'siteTikTokHandle', platform: 'tiktok' },
    ];
    for (const { field, platform } of socialFields) {
      if (data[field] !== undefined) (data as any)[field] = normalizeSocialHandle(data[field], platform);
    }
  }

  async replaceBrandLogo(id: string, file: FileUpload): Promise<Tenant | null> {
    const tenant = await this.tenantRepository.findOne({ where: { id, deletedAt: IsNull() } });
    if (!tenant) throw new NotFoundException('Tenant not found.');
    const tempFilePath = await this.uploadService.stageTenantBrandLogoUpload(file);
    let queueEvents: QueueEvents | undefined;
    try {
      queueEvents = new QueueEvents(this.brandLogoQueue.name, {
        connection: this.brandLogoQueue.opts.connection,
      });
      await queueEvents.waitUntilReady();
      const job = await this.brandLogoQueue.add(
        `Generate tenant branding: ${tenant.name}`.slice(0, 120),
        { tenantId: id, tempFilePath },
        { attempts: 1, removeOnComplete: 100, removeOnFail: 100 },
      );
      await job.waitUntilFinished(queueEvents, 120_000);
      return this.findOne(id, false);
    } finally {
      if (queueEvents) await queueEvents.close();
      await this.uploadService.removeTemporaryTenantBrandLogo(tempFilePath);
    }
  }

  async removeBrandLogo(id: string): Promise<Tenant | null> {
    const tenant = await this.tenantRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!tenant) throw new NotFoundException('Tenant not found.');

    const oldAssets = [tenant.logoUrl, ...(tenant.faviconRenditions ?? []).map(({ url }) => url)]
      .filter((url): url is string => Boolean(url));
    await this.tenantRepository.update(id, {
      logoUrl: null,
      faviconRenditions: [],
    });
    await Promise.allSettled(oldAssets.map((url) => this.uploadService.deleteStoredUploadByUrl(url)));
    return this.findOne(id, false);
  }

  async replaceBrandLogoHorizontal(id: string, file: FileUpload): Promise<Tenant | null> {
    const tenant = await this.tenantRepository.findOne({ where: { id, deletedAt: IsNull() } });
    if (!tenant) throw new NotFoundException('Tenant not found.');
    const tempFilePath = await this.uploadService.stageTenantBrandLogoHorizontalUpload(file);
    let queueEvents: QueueEvents | undefined;
    try {
      queueEvents = new QueueEvents(this.brandLogoQueue.name, {
        connection: this.brandLogoQueue.opts.connection,
      });
      await queueEvents.waitUntilReady();
      const job = await this.brandLogoQueue.add(
        `Generate tenant horizontal logo: ${tenant.name}`.slice(0, 120),
        { tenantId: id, tempFilePath, variant: 'horizontal' },
        { attempts: 1, removeOnComplete: 100, removeOnFail: 100 },
      );
      await job.waitUntilFinished(queueEvents, 120_000);
      return this.findOne(id, false);
    } finally {
      if (queueEvents) await queueEvents.close();
      await this.uploadService.removeTemporaryTenantBrandLogo(tempFilePath);
    }
  }

  async removeBrandLogoHorizontal(id: string): Promise<Tenant | null> {
    const tenant = await this.tenantRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!tenant) throw new NotFoundException('Tenant not found.');

    const oldAssets = [tenant.logoHorizontalUrl, ...(tenant.logoHorizontalRenditions ?? []).map(({ url }) => url)]
      .filter((url): url is string => Boolean(url));
    await this.tenantRepository.update(id, {
      logoHorizontalUrl: null,
      logoHorizontalRenditions: [],
    });
    await Promise.allSettled([...new Set(oldAssets)].map((url) => this.uploadService.deleteStoredUploadByUrl(url)));
    return this.findOne(id, false);
  }

  async processBrandLogoJob(data: TenantBrandLogoGenerateJobData): Promise<void> {
    if (data.variant === 'horizontal') {
      await this.processBrandLogoHorizontalJob(data);
      return;
    }
    const tenant = await this.tenantRepository.findOne({ where: { id: data.tenantId, deletedAt: IsNull() } });
    if (!tenant) throw new NotFoundException('Tenant not found.');
    const assets = await this.uploadService.saveTenantBrandAssetsFromTempFile(data.tempFilePath, tenant.id);
    try {
      await this.tenantRepository.update(tenant.id, assets);
    } catch (error) {
      await Promise.allSettled([
        this.uploadService.deleteStoredUploadByUrl(assets.logoUrl),
        ...assets.faviconRenditions.map(({ url }) => this.uploadService.deleteStoredUploadByUrl(url)),
      ]);
      throw error;
    }
    const oldAssets = [tenant.logoUrl, ...(tenant.faviconRenditions ?? []).map(({ url }) => url)].filter((url): url is string => Boolean(url));
    await Promise.allSettled(oldAssets.map((url) => this.uploadService.deleteStoredUploadByUrl(url)));
  }

  private async processBrandLogoHorizontalJob(data: TenantBrandLogoGenerateJobData): Promise<void> {
    const tenant = await this.tenantRepository.findOne({ where: { id: data.tenantId, deletedAt: IsNull() } });
    if (!tenant) throw new NotFoundException('Tenant not found.');
    const assets = await this.uploadService.saveTenantBrandLogoHorizontalAssetsFromTempFile(data.tempFilePath, tenant.id);
    try {
      await this.tenantRepository.update(tenant.id, assets);
    } catch (error) {
      await Promise.allSettled([
        this.uploadService.deleteStoredUploadByUrl(assets.logoHorizontalUrl),
        ...assets.logoHorizontalRenditions.map(({ url }) => this.uploadService.deleteStoredUploadByUrl(url)),
      ]);
      throw error;
    }
    const oldAssets = [tenant.logoHorizontalUrl, ...(tenant.logoHorizontalRenditions ?? []).map(({ url }) => url)]
      .filter((url): url is string => Boolean(url));
    await Promise.allSettled([...new Set(oldAssets)].map((url) => this.uploadService.deleteStoredUploadByUrl(url)));
  }

  private assertTenantCanBeDeleted(tenant: Tenant): void {
    const defaultTenantCode = process.env.DEFAULT_TENANT_CODE || 'default';
    if (tenant.code === defaultTenantCode) {
      throw new BadRequestException('The default tenant cannot be deleted.');
    }
  }

  async remove(id: string): Promise<void> {
    const tenant = await this.tenantRepository.findOne({
      where: { id },
      withDeleted: true,
    });
    if (!tenant) {
      throw new NotFoundException('Tenant not found.');
    }
    this.assertTenantCanBeDeleted(tenant);
    await this.tenantRepository.softDelete(id);
  }

  async restore(id: string): Promise<Tenant | null> {
    await this.tenantRepository.restore(id);
    return this.findOne(id, false);
  }

  /**
   * Hapus permanen tenant yang **sudah** soft-deleted. FK RESTRICT (mis. units) membuat operasi gagal.
   */
  async forceDelete(id: string): Promise<void> {
    const row = await this.tenantRepository.findOne({
      where: { id },
      withDeleted: true,
    });
    if (!row) {
      throw new NotFoundException('Tenant tidak ditemukan');
    }
    this.assertTenantCanBeDeleted(row);
    if (!row.deletedAt) {
      throw new BadRequestException(
        'Penghapusan permanen hanya untuk tenant yang sudah di-soft-delete.',
      );
    }
    try {
      await this.tenantRepository
        .createQueryBuilder()
        .delete()
        .from(Tenant)
        .where('id = :id', { id })
        .execute();
    } catch (err) {
      assertNoForeignKeyViolation(err);
    }
  }
}
