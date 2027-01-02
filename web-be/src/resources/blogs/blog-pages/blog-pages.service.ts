import { normalizePagination } from '../../../common/pagination/pagination.js';
import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { isAfter, isValid } from 'date-fns';
import { randomUUID } from 'node:crypto';
import { FileUpload } from 'graphql-upload-ts';
import { BlogPage } from './entities/blog-page.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { BlogAccessService } from '../shared/blog-access.service.js';
import { activeRolePermissionCodes, isActiveSuperadmin } from '../../auth/session-access.js';
import { normalizeBlogContent } from '../shared/blog-content.js';
import { UploadService } from '../../../storage/upload.service.js';
import { BlogPageImagesService } from './blog-page-images.service.js';
import { BlogPageImageGenerateService, resetBlogPageImageGenerateState } from './blog-page-image-generate.service.js';
import { BlogPageCreateInput, BlogPageUpdateInput } from './dto/index.js';
import {
  BLOG_PAGE_CONTENT_MAX,
  BLOG_PAGE_SEO_DESCRIPTION_MAX,
  BLOG_PAGE_SEO_TITLE_MAX,
  BLOG_PAGE_SLUG_MAX,
  BLOG_PAGE_SLUG_PATTERN,
  BLOG_PAGE_STATUSES,
  BLOG_PAGE_TITLE_MAX,
  BlogPageStatus,
  slugifyBlogPage,
} from './blog-pages.constants.js';

@Injectable()
export class BlogPagesService {
  constructor(
    @InjectRepository(BlogPage) private readonly blogPageRepository: Repository<BlogPage>,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    private readonly blogAccess: BlogAccessService,
    private readonly uploadService: UploadService,
    private readonly blogPageImages: BlogPageImagesService,
    private readonly imageGenerate: BlogPageImageGenerateService,
  ) {}

  private assertPublishPermission(user: User): void {
    if (isActiveSuperadmin(user)) return;
    if (!activeRolePermissionCodes(user).has('blog_pages.publish')) {
      throw new ForbiddenException('Insufficient permissions. Required permissions: blog_pages.publish');
    }
  }

  private normalizeSlug(raw: string | undefined, title: string): string {
    const slug = slugifyBlogPage(raw || title);
    if (!slug || slug.length > BLOG_PAGE_SLUG_MAX || !BLOG_PAGE_SLUG_PATTERN.test(slug)) {
      throw new BadRequestException('Slug may contain only lowercase letters, numbers, and hyphens.');
    }
    return slug;
  }

  private parseStatus(value: string | undefined, fallback: BlogPageStatus): BlogPageStatus {
    const status = String(value || fallback).trim() as BlogPageStatus;
    if (!BLOG_PAGE_STATUSES.includes(status)) throw new BadRequestException('Page status is not valid.');
    return status;
  }

  private parseDate(value: Date | string | null | undefined): Date | null {
    if (value == null || value === '') return null;
    const date = value instanceof Date ? value : new Date(value);
    if (!isValid(date)) throw new BadRequestException('Publish date is not valid.');
    return date;
  }

  private resolveSchedule(status: BlogPageStatus, publishedAt: Date | null) {
    if (status === 'scheduled') {
      if (!publishedAt) throw new BadRequestException('Scheduled page needs a publish date.');
      if (!isAfter(publishedAt, new Date())) throw new BadRequestException('Scheduled page needs a publish date in the future.');
    }
    if (status === 'published' && !publishedAt) publishedAt = new Date();
    if (status === 'draft') publishedAt = null;
    return { status, publishedAt };
  }

  private async validateParent(parentId: string | null | undefined, tenantId: string, blogPageId?: string): Promise<BlogPage | null> {
    if (!parentId) return null;
    const seen = new Set<string>();
    let currentId: string | null = parentId;
    let directParent: BlogPage | null = null;
    while (currentId) {
      if (currentId === blogPageId) throw new BadRequestException('A page cannot be its own ancestor.');
      if (seen.has(currentId)) throw new BadRequestException('Page hierarchy contains a cycle.');
      seen.add(currentId);
      const current = await this.blogPageRepository.findOne({
        where: { id: currentId, tenantId, deletedAt: IsNull() },
      });
      if (!current) throw new BadRequestException('Parent page was not found.');
      if (!directParent) directParent = current;
      currentId = current.parentId;
    }
    return directParent;
  }

  private async hydrate(page: BlogPage, tenantId: string): Promise<BlogPage> {
    const [author, parent] = await Promise.all([
      this.userRepository.findOne({ where: { id: page.authorUserId } }),
      page.parentId
        ? this.blogPageRepository.findOne({ where: { id: page.parentId, tenantId, deletedAt: IsNull() } })
        : Promise.resolve(null),
    ]);
    page.authorName = author?.fullname?.trim() || author?.username || null;
    page.parent = parent;
    const segments = [page.slug];
    const seen = new Set([page.id]);
    let current = parent;
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      segments.unshift(current.slug);
      current = current.parentId
        ? await this.blogPageRepository.findOne({ where: { id: current.parentId, tenantId, deletedAt: IsNull() } })
        : null;
    }
    page.path = `/${segments.join('/')}`;
    return page;
  }

  async findOne(id: string, tenantId: string | null | undefined, isDeleted = false): Promise<BlogPage | null> {
    const activeTenantId = await this.blogAccess.assertActiveTenant(tenantId);
    const page = await this.blogPageRepository.findOne({
      where: { id, tenantId: activeTenantId, deletedAt: isDeleted ? Not(IsNull()) : IsNull() },
      ...(isDeleted ? { withDeleted: true } : {}),
    });
    if (!page) return null;
    const hydrated = await this.hydrate(page, activeTenantId);
    const images = await this.blogPageImages.findByBlogPageIds([page.id]);
    return this.blogPageImages.attach([hydrated], images)[0];
  }

  async findAllPaginated(
    tenantId: string | null | undefined,
    options: { page?: number; limit?: number; search?: string; sortBy?: string; descending?: boolean; isDeleted?: boolean; status?: string; parentId?: string } = {},
  ) {
    const activeTenantId = await this.blogAccess.assertActiveTenant(tenantId);
    const { page, limit } = normalizePagination(options.page, options.limit);
    const qb = this.blogPageRepository.createQueryBuilder('page');
    if (options.isDeleted) qb.withDeleted().where('page.deletedAt IS NOT NULL');
    else qb.where('page.deletedAt IS NULL');
    qb.andWhere('page.tenantId = :tenantId', { tenantId: activeTenantId });
    if (options.search?.trim()) {
      qb.andWhere('(page.title ILIKE :search OR page.slug ILIKE :search)', { search: `%${options.search.trim()}%` });
    }
    if (options.status) qb.andWhere('page.status = :status', { status: options.status });
    if (options.parentId) qb.andWhere('page.parentId = :parentId', { parentId: options.parentId });
    const sortBy = ['title', 'slug', 'status', 'publishedAt', 'createdAt', 'updatedAt'].includes(options.sortBy || '')
      ? options.sortBy!
      : 'updatedAt';
    const [rows, total] = await qb
      .orderBy(`page.${sortBy}`, options.descending === false ? 'ASC' : 'DESC', sortBy === 'publishedAt' ? 'NULLS LAST' : undefined)
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    const hydratedRows = await Promise.all(rows.map((row) => this.hydrate(row, activeTenantId)));
    const data = this.blogPageImages.attach(hydratedRows, await this.blogPageImages.findByBlogPageIds(rows.map((row) => row.id)));
    const totalPages = Math.ceil(total / limit);
    return { data, total, page, limit, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 };
  }

  async create(input: BlogPageCreateInput, user: User, newId?: string): Promise<BlogPage> {
    const tenantId = await this.blogAccess.assertActiveTenant(user.activeTenantId);
    const title = String(input.title || '').trim();
    if (!title) throw new BadRequestException('Title is required.');
    if (title.length > BLOG_PAGE_TITLE_MAX) throw new BadRequestException(`Title must be at most ${BLOG_PAGE_TITLE_MAX} characters.`);
    const content = normalizeBlogContent(input.content);
    if (!content.trim() || content.length > BLOG_PAGE_CONTENT_MAX) throw new BadRequestException('Content is required.');
    const parent = await this.validateParent(input.parentId, tenantId);
    const status = this.parseStatus(input.status, 'draft');
    if (status !== 'draft') this.assertPublishPermission(user);
    const schedule = this.resolveSchedule(status, this.parseDate(input.publishedAt));
    const seoTitle = String(input.seoTitle || '').trim() || null;
    const seoDescription = String(input.seoDescription || '').trim() || null;
    if (seoTitle && seoTitle.length > BLOG_PAGE_SEO_TITLE_MAX) throw new BadRequestException(`SEO title must be at most ${BLOG_PAGE_SEO_TITLE_MAX} characters.`);
    if (seoDescription && seoDescription.length > BLOG_PAGE_SEO_DESCRIPTION_MAX) throw new BadRequestException(`SEO description must be at most ${BLOG_PAGE_SEO_DESCRIPTION_MAX} characters.`);
    const row = this.blogPageRepository.create({
      ...(newId ? { id: newId } : {}),
      tenantId,
      parentId: parent?.id ?? null,
      authorUserId: user.id,
      title,
      slug: this.normalizeSlug(input.slug, title),
      content,
      imageAlt: this.normalizeImageAlt(input.imageAlt),
      imageUrl: null,
      status: schedule.status,
      publishedAt: schedule.publishedAt,
      seoTitle,
      seoDescription,
      showInNavigation: input.showInNavigation === true,
      navigationOrder: this.normalizeNavigationOrder(input.navigationOrder),
    });
    try {
      const saved = await this.hydrate(await this.blogPageRepository.save(row), tenantId);
      return this.blogPageImages.attach([saved], [])[0];
    } catch (error: any) {
      if (error?.code === '23505') throw new BadRequestException('Page slug is already used under this parent.');
      throw error;
    }
  }

  async update(id: string, input: BlogPageUpdateInput, user: User): Promise<BlogPage | null> {
    const existing = await this.findOne(id, user.activeTenantId);
    if (!existing) return null;
    const patch: Partial<BlogPage> = {};
    if (input.title !== undefined) {
      const title = String(input.title || '').trim();
      if (!title) throw new BadRequestException('Title is required.');
      if (title.length > BLOG_PAGE_TITLE_MAX) throw new BadRequestException(`Title must be at most ${BLOG_PAGE_TITLE_MAX} characters.`);
      patch.title = title;
    }
    if (input.slug !== undefined || input.title !== undefined) patch.slug = this.normalizeSlug(input.slug, patch.title || existing.title);
    if (input.parentId !== undefined) {
      const parent = await this.validateParent(input.parentId, existing.tenantId, id);
      patch.parentId = parent?.id ?? null;
    }
    if (input.content !== undefined) {
      const content = normalizeBlogContent(input.content);
      if (!content.trim()) throw new BadRequestException('Content is required.');
      if (content.length > BLOG_PAGE_CONTENT_MAX) throw new BadRequestException(`Content must be at most ${BLOG_PAGE_CONTENT_MAX} characters.`);
      patch.content = content;
    }
    if (input.imageAlt !== undefined) patch.imageAlt = this.normalizeImageAlt(input.imageAlt);
    if (input.seoTitle !== undefined) {
      const value = String(input.seoTitle || '').trim() || null;
      if (value && value.length > BLOG_PAGE_SEO_TITLE_MAX) throw new BadRequestException(`SEO title must be at most ${BLOG_PAGE_SEO_TITLE_MAX} characters.`);
      patch.seoTitle = value;
    }
    if (input.seoDescription !== undefined) {
      const value = String(input.seoDescription || '').trim() || null;
      if (value && value.length > BLOG_PAGE_SEO_DESCRIPTION_MAX) throw new BadRequestException(`SEO description must be at most ${BLOG_PAGE_SEO_DESCRIPTION_MAX} characters.`);
      patch.seoDescription = value;
    }
    const nextStatus = this.parseStatus(input.status, existing.status);
    const nextPublishedAt = input.publishedAt !== undefined ? this.parseDate(input.publishedAt) : existing.publishedAt;
    if (nextStatus !== existing.status || (input.publishedAt !== undefined && nextPublishedAt?.getTime() !== existing.publishedAt?.getTime())) {
      this.assertPublishPermission(user);
    }
    const schedule = this.resolveSchedule(nextStatus, nextPublishedAt);
    patch.status = schedule.status;
    patch.publishedAt = schedule.publishedAt;
    if (input.showInNavigation !== undefined) patch.showInNavigation = input.showInNavigation === true;
    if (input.navigationOrder !== undefined) {
      patch.navigationOrder = this.normalizeNavigationOrder(input.navigationOrder);
    }
    try {
      await this.blogPageRepository.update(id, patch);
    } catch (error: any) {
      if (error?.code === '23505') throw new BadRequestException('Page slug is already used under this parent.');
      throw error;
    }
    return this.findOne(id, existing.tenantId);
  }

  private normalizeImageAlt(value: string | null | undefined): string | null {
    const normalized = String(value ?? '').trim();
    if (normalized.length > 500) throw new BadRequestException('Image alt text must be at most 500 characters.');
    return normalized || null;
  }

  private normalizeNavigationOrder(value: number | null | undefined): number {
    const parsed = Number(value ?? 0);
    if (!Number.isFinite(parsed)) {
      throw new BadRequestException('Navigation order must be an integer.');
    }
    const order = Math.trunc(parsed);
    if (order < -100_000 || order > 100_000) {
      throw new BadRequestException('Navigation order is out of range.');
    }
    return order;
  }

  private isPublishedNow(page: BlogPage, now = new Date()): boolean {
    return (
      page.status === 'published' &&
      (!page.publishedAt || page.publishedAt.getTime() <= now.getTime())
    );
  }

  async findPublicNavigation(tenantCode: string): Promise<BlogPage[]> {
    const tenantId = await this.blogAccess.findActiveTenantIdByCode(tenantCode);
    if (!tenantId) return [];
    const now = new Date();
    const rows = await this.blogPageRepository.find({
      where: {
        tenantId,
        deletedAt: IsNull(),
        parentId: IsNull(),
        showInNavigation: true,
        status: 'published',
      },
      order: { navigationOrder: 'ASC', title: 'ASC' },
    });
    const published = rows.filter((row) => this.isPublishedNow(row, now));
    return Promise.all(published.map((row) => this.hydrate(row, tenantId)));
  }

  async findPublicPublishedByPath(
    tenantCode: string,
    path: string,
  ): Promise<BlogPage | null> {
    const tenantId = await this.blogAccess.findActiveTenantIdByCode(tenantCode);
    if (!tenantId) return null;
    const trimmed = String(path || '').trim().replace(/\/+$/, '').replace(/^\/+/, '');
    if (!trimmed) return null;
    const segments = trimmed.split('/').filter(Boolean);
    if (!segments.length) return null;
    const now = new Date();
    let parentId: string | null = null;
    let page: BlogPage | null = null;
    for (const slug of segments) {
      const where =
        parentId == null
          ? {
              tenantId,
              slug,
              parentId: IsNull(),
              deletedAt: IsNull(),
              status: 'published' as BlogPageStatus,
            }
          : {
              tenantId,
              slug,
              parentId,
              deletedAt: IsNull(),
              status: 'published' as BlogPageStatus,
            };
      page = await this.blogPageRepository.findOne({ where });
      if (!page || !this.isPublishedNow(page, now)) return null;
      parentId = page.id;
    }
    if (!page) return null;
    const hydrated = await this.hydrate(page, tenantId);
    const images = await this.blogPageImages.findByBlogPageIds([page.id]);
    return this.blogPageImages.attach([hydrated], images)[0];
  }

  async publish(id: string, user: User): Promise<BlogPage | null> {
    this.assertPublishPermission(user);
    const existing = await this.findOne(id, user.activeTenantId);
    if (!existing) return null;
    if (existing.status !== 'published') {
      await this.blogPageRepository.update(id, { status: 'published', publishedAt: new Date() });
    }
    return this.findOne(id, existing.tenantId);
  }

  async unpublish(id: string, user: User): Promise<BlogPage | null> {
    this.assertPublishPermission(user);
    const existing = await this.findOne(id, user.activeTenantId);
    if (!existing) return null;
    if (existing.status !== 'draft' || existing.publishedAt) {
      await this.blogPageRepository.update(id, { status: 'draft', publishedAt: null });
    }
    return this.findOne(id, existing.tenantId);
  }

  async queueImageGenerate(ids: string[], tenantId: string | null | undefined): Promise<{ queuedCount: number; skippedCount: number }> {
    return this.imageGenerate.queueGenerate(ids, tenantId);
  }

  async remove(id: string, tenantId: string | null | undefined): Promise<void> {
    const existing = await this.findOne(id, tenantId);
    if (!existing) return;
    const children = await this.blogPageRepository.count({ where: { tenantId: existing.tenantId, parentId: id, deletedAt: IsNull() } });
    if (children > 0) throw new BadRequestException('Move or delete child blog_pages before deleting this page.');
    await this.blogPageRepository.softDelete(id);
  }

  async restore(id: string, tenantId: string | null | undefined): Promise<BlogPage | null> {
    const existing = await this.findOne(id, tenantId, true);
    if (!existing) return null;
    if (existing.parentId) await this.validateParent(existing.parentId, existing.tenantId, id);
    await this.blogPageRepository.restore(id);
    return this.findOne(id, existing.tenantId);
  }

  async saveWithImage(
    id: string | null,
    input: BlogPageCreateInput | BlogPageUpdateInput,
    user: User,
    file?: FileUpload | null,
    removeImage = false,
  ): Promise<BlogPage> {
    if (file && removeImage) throw new BadRequestException('Choose an image or remove it, not both.');
    const tenantId = await this.blogAccess.assertActiveTenant(user.activeTenantId);
    const blogPageId = id || randomUUID();
    const existing = id ? await this.findOne(id, tenantId) : null;
    if (id && !existing) throw new BadRequestException('Page not found.');
    let uploadedUrl: string | null = null;
    let imageCommitted = false;
    try {
      if (file) uploadedUrl = (await this.uploadService.saveBlogPostImageFromUpload(file, blogPageId, 'page-image', 'blogs/pages')).url;
      let saved = id
        ? await this.update(id, input as BlogPageUpdateInput, user)
        : await this.create(input as BlogPageCreateInput, user, blogPageId);
      if (!saved) throw new BadRequestException('Page not found.');
      if (file || removeImage) {
        await this.imageGenerate.cancelWaitingJob(existing?.imageGenerateJobId);
        await this.blogPageRepository.update(blogPageId, { imageUrl: uploadedUrl, ...resetBlogPageImageGenerateState });
        imageCommitted = true;
        const obsoleteDerived = await this.blogPageImages.deleteDerived(blogPageId);
        await this.imageGenerate.deleteDerivedFiles(obsoleteDerived);
        saved = await this.findOne(blogPageId, tenantId);
        if (!saved) throw new BadRequestException('Page could not be loaded after save.');
      }
      if ((file || removeImage) && existing?.imageUrl) {
        await this.uploadService.deleteStoredUploadByUrl(existing.imageUrl);
      }
      return saved;
    } catch (error) {
      if (uploadedUrl && !imageCommitted) await this.uploadService.deleteStoredUploadByUrl(uploadedUrl);
      throw error;
    }
  }
}
