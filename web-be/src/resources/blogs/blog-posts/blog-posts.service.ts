import { normalizePagination } from '../../../common/pagination/pagination.js';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import { isValid, isAfter } from 'date-fns';
import { FileUpload } from 'graphql-upload-ts';
import { randomUUID } from 'node:crypto';
import { BlogPost } from './entities/blog-post.entity.js';
import { BlogCategory } from '../blog-categories/entities/blog-category.entity.js';
import { BlogTag } from '../blog-tags/entities/blog-tag.entity.js';
import { BlogPostTag } from './entities/blog-post-tag.entity.js';
import { BlogPostImage } from './entities/blog-post-image.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { socialHandleUrl } from '../../../common/social-profile.js';
import { BlogAccessService } from '../shared/blog-access.service.js';
import { BlogCategoriesService } from '../blog-categories/blog-categories.service.js';
import { BlogTagsService } from '../blog-tags/blog-tags.service.js';
import { BlogPostImagesService } from './blog-post-images.service.js';
import { UploadService } from '../../../storage/upload.service.js';
import {
  BlogPostImageGenerateService,
  resetBlogPostImageGenerateState,
} from './blog-post-image-generate.service.js';
import {
  activeRolePermissionCodes,
  isActiveSuperadmin,
} from '../../auth/session-access.js';
import {
  BLOG_POST_EXCERPT_MAX,
  BLOG_POST_PUBLISH_STATUSES,
  BLOG_POST_SEO_DESCRIPTION_MAX,
  BLOG_POST_SEO_TITLE_MAX,
  BLOG_POST_SLUG_MAX,
  BLOG_POST_STATUSES,
  BLOG_POST_TITLE_MAX,
  type BlogPostStatus,
} from './blog-posts.constants.js';
import { BLOG_SLUG_PATTERN, slugifyBlogValue } from '../shared/blog-slug.constants.js';
import { BLOG_DERIVED_IMAGE_KINDS, BLOG_IMAGE_HEIGHT, BLOG_IMAGE_WIDTH } from '../shared/blog-image.constants.js';
import type { BlogPostCreateInput, BlogPostUpdateInput } from './dto/index.js';
import { normalizeBlogContent } from '../shared/blog-content.js';

@Injectable()
export class BlogPostsService {
  constructor(
    @InjectRepository(BlogPost)
    private readonly blogPostRepository: Repository<BlogPost>,
    @InjectRepository(BlogPostTag)
    private readonly postTagRepository: Repository<BlogPostTag>,
    @InjectRepository(BlogCategory)
    private readonly categoryRepository: Repository<BlogCategory>,
    @InjectRepository(BlogTag)
    private readonly tagRepository: Repository<BlogTag>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly blogAccess: BlogAccessService,
    private readonly categoriesService: BlogCategoriesService,
    private readonly tagsService: BlogTagsService,
    private readonly uploadService: UploadService,
    private readonly blogPostImages: BlogPostImagesService,
    private readonly imageGenerate: BlogPostImageGenerateService,
  ) {}

  private isUniqueViolation(err: unknown): boolean {
    const code =
      (err as { code?: string; driverError?: { code?: string } })?.code ||
      (err as { driverError?: { code?: string } })?.driverError?.code;
    return code === '23505';
  }

  private normalizeSlug(raw: string | undefined, fallbackTitle: string): string {
    const source = String(raw || '').trim() || fallbackTitle;
    const slug = slugifyBlogValue(source, BLOG_POST_SLUG_MAX);
    if (!slug || !BLOG_SLUG_PATTERN.test(slug)) {
      throw new BadRequestException(
        'Slug may contain only lowercase letters, numbers, and hyphens.',
      );
    }
    return slug;
  }

  private parseStatus(value: string | undefined, fallback: BlogPostStatus): BlogPostStatus {
    const status = String(value || fallback).trim() as BlogPostStatus;
    if (!BLOG_POST_STATUSES.includes(status)) {
      throw new BadRequestException('BlogPost status is not valid.');
    }
    return status;
  }

  private parsePublishedAt(value: Date | string | null | undefined): Date | null {
    if (value == null || value === '') return null;
    const date = value instanceof Date ? value : new Date(value);
    if (!isValid(date)) {
      throw new BadRequestException('Publish date is not valid.');
    }
    return date;
  }

  private assertPublishPermission(
    user: User,
    nextStatus: BlogPostStatus,
    previousStatus?: BlogPostStatus,
  ): void {
    const touchesPublish =
      BLOG_POST_PUBLISH_STATUSES.includes(nextStatus) ||
      (previousStatus != null &&
        BLOG_POST_PUBLISH_STATUSES.includes(previousStatus) &&
        nextStatus !== previousStatus);
    if (!touchesPublish) return;
    if (isActiveSuperadmin(user)) return;
    if (!activeRolePermissionCodes(user).has('blog_posts.publish')) {
      throw new ForbiddenException(
        'Insufficient permissions. Required permissions: blog_posts.publish',
      );
    }
  }

  private resolveSchedule(
    status: BlogPostStatus,
    publishedAt: Date | null,
  ): { status: BlogPostStatus; publishedAt: Date | null } {
    if (status === 'draft') {
      return { status, publishedAt };
    }
    if (status === 'scheduled') {
      if (!publishedAt) {
        throw new BadRequestException(
          'Scheduled blog needs a publish date.',
        );
      }
      if (!isAfter(publishedAt, new Date())) {
        throw new BadRequestException(
          'Scheduled blog needs a publish date in the future.',
        );
      }
      return { status, publishedAt };
    }
    if (status === 'published') {
      return { status, publishedAt: publishedAt ?? new Date() };
    }
    return { status, publishedAt };
  }

  private async hydrate(rows: BlogPost[], tenantId: string): Promise<BlogPost[]> {
    if (rows.length === 0) return rows;
    const blogPostIds = rows.map((row) => row.id);
    const blogCategoryIds = [
      ...new Set(rows.map((row) => row.blogCategoryId).filter(Boolean)),
    ] as string[];
    const authorIds = [...new Set(rows.map((row) => row.authorUserId))];
    const [categories, authors, links, images] = await Promise.all([
      blogCategoryIds.length
        ? this.categoryRepository.find({
            where: { id: In(blogCategoryIds), tenantId },
          })
        : Promise.resolve([] as BlogCategory[]),
      this.userRepository.find({
        where: { id: In(authorIds) },
      }),
      this.postTagRepository.find({ where: { blogPostId: In(blogPostIds) } }),
      this.blogPostImages.findByBlogPostIds(blogPostIds),
    ]);
    this.blogPostImages.attach(rows, images);
    const blogTagIds = [...new Set(links.map((link) => link.blogTagId))];
    const tags = blogTagIds.length
      ? await this.tagRepository.find({
          where: { id: In(blogTagIds), tenantId },
        })
      : [];
    const categoryById = new Map(categories.map((row) => [row.id, row]));
    const authorById = new Map(authors.map((row) => [row.id, row]));
    const tagById = new Map(tags.map((row) => [row.id, row]));
    const tagsByBlog = new Map<string, BlogTag[]>();
    for (const link of links) {
      const tag = tagById.get(link.blogTagId);
      if (!tag) continue;
      const list = tagsByBlog.get(link.blogPostId) ?? [];
      list.push(tag);
      tagsByBlog.set(link.blogPostId, list);
    }
    for (const row of rows) {
      row.category = row.blogCategoryId
        ? categoryById.get(row.blogCategoryId) ?? null
        : null;
      row.tags = tagsByBlog.get(row.id) ?? [];
      const author = authorById.get(row.authorUserId);
      const fullName = [author?.firstName, author?.lastName]
        .filter(Boolean)
        .join(' ')
        .trim();
      row.authorName =
        fullName || author?.username || author?.email || null;
      row.authorDisplayName = fullName || author?.username || null;
      row.authorUsername = author?.username ?? null;
      row.authorProfileUrl = author?.authorProfileUrl ?? null;
      row.authorInstagramUrl = socialHandleUrl('instagram', author?.authorInstagramHandle);
      row.authorXUrl = socialHandleUrl('x', author?.authorXHandle);
      row.authorFacebookUrl = socialHandleUrl('facebook', author?.authorFacebookHandle);
      row.authorYouTubeUrl = socialHandleUrl('youtube', author?.authorYouTubeHandle);
      row.authorTikTokUrl = socialHandleUrl('tiktok', author?.authorTikTokHandle);
    }
    return rows;
  }

  private async replaceTags(blogPostId: string, blogTagIds: string[]): Promise<void> {
    await this.postTagRepository.delete({ blogPostId });
    if (blogTagIds.length === 0) return;
    await this.postTagRepository.save(
      blogTagIds.map((blogTagId) => this.postTagRepository.create({ blogPostId, blogTagId })),
    );
  }

  async findOne(
    id: string,
    tenantId: string | null | undefined,
    isDeleted = false,
  ): Promise<BlogPost | null> {
    const activeTenantId = await this.blogAccess.assertActiveTenant(tenantId);
    const row = await this.blogPostRepository.findOne({
      where: {
        id,
        tenantId: activeTenantId,
        deletedAt: isDeleted ? Not(IsNull()) : IsNull(),
      },
      ...(isDeleted ? { withDeleted: true } : {}),
    });
    if (!row) return null;
    const [hydrated] = await this.hydrate([row], activeTenantId);
    return hydrated;
  }

  async findAllPaginated(
    tenantId: string | null | undefined,
    page = 1,
    limit = 10,
    search?: string,
    sortBy = 'createdAt',
    descending = true,
    isDeleted = false,
    status?: string,
    blogCategoryId?: string,
    featured?: boolean,
  ) {
    const activeTenantId = await this.blogAccess.assertActiveTenant(tenantId);
    const skip = (page - 1) * limit;
    const qb = this.blogPostRepository.createQueryBuilder('blog');
    if (isDeleted) {
      qb.withDeleted().where('blog.deletedAt IS NOT NULL');
    } else {
      qb.where('blog.deletedAt IS NULL');
    }
    qb.andWhere('blog.tenantId = :tenantId', { tenantId: activeTenantId });
    if (search) {
      qb.andWhere(
        '(blog.title ILIKE :search OR blog.slug ILIKE :search OR blog.excerpt ILIKE :search)',
        { search: `%${search}%` },
      );
    }
    if (status) {
      qb.andWhere('blog.status = :status', { status });
    }
    if (blogCategoryId) {
      qb.andWhere('blog.blogCategoryId = :blogCategoryId', { blogCategoryId });
    }
    if (typeof featured === 'boolean') {
      qb.andWhere('blog.featured = :featured', { featured });
    }
    const allowedSortFields = [
      'createdAt',
      'updatedAt',
      'title',
      'slug',
      'status',
      'publishedAt',
    ];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const total = await qb.getCount();
    const data = await qb
      .orderBy(
        `blog.${sortField}`,
        descending ? 'DESC' : 'ASC',
        sortField === 'publishedAt' ? 'NULLS LAST' : undefined,
      )
      .skip(skip)
      .take(limit)
      .getMany();
    await this.hydrate(data, activeTenantId);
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

  async findPublicPublishedPaginated(
    tenantCode: string,
    page = 1,
    limit = 10,
    search?: string,
    categoryName?: string,
    authorUsername?: string,
  ) {
    const tenantId = await this.blogAccess.findActiveTenantIdByCode(tenantCode);
    const { page: safePage, limit: safeLimit } = normalizePagination(page, limit, { maxLimit: 50 });
    if (!tenantId) {
      return {
        data: [], total: 0, page: safePage, limit: safeLimit,
        totalPages: 0, hasNextPage: false, hasPreviousPage: false, categories: [],
      };
    }

    const now = new Date();
    const publishedQb = this.blogPostRepository.createQueryBuilder('blog')
      .where('blog.tenantId = :tenantId', { tenantId })
      .andWhere('blog.deletedAt IS NULL')
      .andWhere('blog.status = :status', { status: 'published' })
      .andWhere('(blog.publishedAt IS NULL OR blog.publishedAt <= :now)', { now });
    const categoryRows = await publishedQb.clone()
      .select('blog.blogCategoryId', 'blogCategoryId')
      .addSelect('COUNT(blog.id)', 'count')
      .groupBy('blog.blogCategoryId')
      .getRawMany<{ blogCategoryId: string; count: string }>();
    const blogCategoryIds = categoryRows.map((row) => row.blogCategoryId).filter(Boolean);
    const categoriesById = blogCategoryIds.length
      ? await this.categoryRepository.find({ where: { id: In(blogCategoryIds), tenantId } })
      : [];
    const categoryCounts = categoriesById
      .map((category) => ({
        name: category.name,
        count: Number(categoryRows.find((row) => row.blogCategoryId === category.id)?.count ?? 0),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const qb = publishedQb.clone();
    const normalizedAuthorUsername = String(authorUsername || '').trim();
    if (normalizedAuthorUsername) {
      qb.innerJoin(
        User,
        'author',
        'author.id = blog.authorUserId AND author.deletedAt IS NULL',
      ).andWhere('author.username = :authorUsername', {
        authorUsername: normalizedAuthorUsername,
      });
    }
    if (categoryName) {
      const category = categoriesById.find((row) => row.name === categoryName.trim());
      if (!category) {
        return {
          data: [], total: 0, page: safePage, limit: safeLimit,
          totalPages: 0, hasNextPage: false, hasPreviousPage: false,
          categories: categoryCounts,
        };
      }
      qb.andWhere('blog.blogCategoryId = :blogCategoryId', { blogCategoryId: category.id });
    }
    const normalizedSearch = String(search || '').trim();
    if (normalizedSearch) {
      qb.andWhere(
        `(
          blog.title ILIKE :search OR blog.slug ILIKE :search OR blog.excerpt ILIKE :search
          OR EXISTS (
            SELECT 1 FROM public.blog_categories category
            WHERE category.id = blog."blogCategoryId" AND category.name ILIKE :search
          )
          OR EXISTS (
            SELECT 1 FROM public.blog_post_tags post_tag
            INNER JOIN public.blog_tags tag ON tag.id = post_tag."blogTagId"
            WHERE post_tag."blogPostId" = blog.id AND tag.name ILIKE :search
          )
        )`,
        { search: `%${normalizedSearch}%` },
      );
    }
    const total = await qb.getCount();
    const data = await qb
      .orderBy('blog.publishedAt', 'DESC', 'NULLS LAST')
      .addOrderBy('blog.createdAt', 'DESC')
      .skip((safePage - 1) * safeLimit)
      .take(safeLimit)
      .getMany();
    await this.hydrate(data, tenantId);
    const totalPages = Math.ceil(total / safeLimit);
    return {
      data,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPreviousPage: safePage > 1,
      categories: categoryCounts,
    };
  }

  async findPublicPublishedBySlug(tenantCode: string, slug: string) {
    const tenantId = await this.blogAccess.findActiveTenantIdByCode(tenantCode);
    if (!tenantId) return null;
    const normalizedSlug = String(slug || '').trim();
    if (!normalizedSlug) return null;
    const now = new Date();
    const row = await this.blogPostRepository
      .createQueryBuilder('blog')
      .where('blog.tenantId = :tenantId', { tenantId })
      .andWhere('blog.slug = :slug', { slug: normalizedSlug })
      .andWhere('blog.deletedAt IS NULL')
      .andWhere('blog.status = :status', { status: 'published' })
      .andWhere('(blog.publishedAt IS NULL OR blog.publishedAt <= :now)', { now })
      .getOne();
    if (!row) return null;
    const [hydrated] = await this.hydrate([row], tenantId);
    return hydrated;
  }

  async create(input: BlogPostCreateInput, user: User, newId?: string): Promise<BlogPost> {
    const activeTenantId = await this.blogAccess.assertActiveTenant(
      user.activeTenantId,
    );
    const title = String(input.title || '').trim();
    if (!title) throw new BadRequestException('Title is required.');
    if (title.length > BLOG_POST_TITLE_MAX) {
      throw new BadRequestException(
        `Title must be at most ${BLOG_POST_TITLE_MAX} characters.`,
      );
    }
    const content = normalizeBlogContent(input.content);
    const excerpt = String(input.excerpt || '').trim() || null;
    if (excerpt && excerpt.length > BLOG_POST_EXCERPT_MAX) {
      throw new BadRequestException(
        `Excerpt must be at most ${BLOG_POST_EXCERPT_MAX} characters.`,
      );
    }
    const status = this.parseStatus(input.status, 'draft');
    this.assertPublishPermission(user, status);
    const schedule = this.resolveSchedule(
      status,
      this.parsePublishedAt(input.publishedAt),
    );
    const slug = this.normalizeSlug(input.slug, title);
    const blogCategoryId = input.blogCategoryId
      ? String(input.blogCategoryId)
      : (await this.categoriesService.requireDefault(activeTenantId)).id;
    await this.categoriesService.requireActive(blogCategoryId, activeTenantId);
    const tags = await this.tagsService.requireActiveIds(
      input.blogTagIds ?? [],
      activeTenantId,
    );
    const seoTitle = String(input.seoTitle || '').trim() || null;
    const seoDescription = String(input.seoDescription || '').trim() || null;
    if (seoTitle && seoTitle.length > BLOG_POST_SEO_TITLE_MAX) {
      throw new BadRequestException(
        `SEO title must be at most ${BLOG_POST_SEO_TITLE_MAX} characters.`,
      );
    }
    if (seoDescription && seoDescription.length > BLOG_POST_SEO_DESCRIPTION_MAX) {
      throw new BadRequestException(
        `SEO description must be at most ${BLOG_POST_SEO_DESCRIPTION_MAX} characters.`,
      );
    }
    const row = this.blogPostRepository.create({
      ...(newId ? { id: newId } : {}),
      tenantId: activeTenantId,
      blogCategoryId,
      authorUserId: user.id,
      title,
      slug,
      excerpt,
      content,
      imageAlt: this.normalizeImageAlt(input.imageAlt),
      status: schedule.status,
      featured: input.featured === true,
      commentsEnabled: input.commentsEnabled !== false,
      publishedAt: schedule.publishedAt,
      seoTitle,
      seoDescription,
    });
    try {
      const saved = await this.blogPostRepository.save(row);
      await this.replaceTags(
        saved.id,
        tags.map((tag) => tag.id),
      );
      const hydrated = await this.findOne(saved.id, activeTenantId);
      if (!hydrated) {
        throw new BadRequestException('BlogPost could not be loaded after save.');
      }
      return hydrated;
    } catch (err) {
      if (this.isUniqueViolation(err)) {
        throw new BadRequestException('BlogPost slug is already used.');
      }
      throw err;
    }
  }

  async duplicate(id: string, user: User): Promise<BlogPost> {
    const tenantId = await this.blogAccess.assertActiveTenant(user.activeTenantId);
    const source = await this.findOne(id, tenantId);
    if (!source) throw new BadRequestException('BlogPost not found.');
    const copySuffix = ' (Copy)';
    const title = `${source.title.slice(0, Math.max(0, BLOG_POST_TITLE_MAX - copySuffix.length))}${copySuffix}`;
    const baseSlug = this.normalizeSlug(`${source.slug}-copy`, title);
    let slug = baseSlug;
    for (let suffix = 2; await this.blogPostRepository.findOne({ where: { tenantId, slug }, withDeleted: true }); suffix += 1) {
      const suffixText = `-${suffix}`;
      slug = `${baseSlug.slice(0, BLOG_POST_SLUG_MAX - suffixText.length)}${suffixText}`;
    }
    return this.create({
      title,
      slug,
      excerpt: source.excerpt || undefined,
      content: source.content,
      blogCategoryId: source.blogCategoryId,
      blogTagIds: (source.tags || []).map((tag) => tag.id),
      status: 'draft',
      featured: false,
      publishedAt: null,
      seoTitle: source.seoTitle || undefined,
      seoDescription: source.seoDescription || undefined,
    }, user);
  }

  async saveWithImage(
    id: string | null,
    input: BlogPostCreateInput | BlogPostUpdateInput,
    user: User,
    file?: FileUpload | null,
    removeImage = false,
  ): Promise<BlogPost> {
    if (file && removeImage) throw new BadRequestException('Choose an image or remove it, not both.');
    const tenantId = await this.blogAccess.assertActiveTenant(user.activeTenantId);
    const blogPostId = id || randomUUID();
    let uploadedUrl: string | null = null;
    let previousUrls: string[] = [];
    let previousJobId: string | null = null;
    let committed = false;
    let savedBlog: BlogPost | null = null;
    try {
      if (file) {
        uploadedUrl = (await this.uploadService.saveBlogPostImageFromUpload(file, blogPostId, 'blog-image')).url;
      }
      await this.blogPostRepository.manager.transaction(async (manager) => {
        const blogPosts = manager.getRepository(BlogPost);
        if (id) {
          const locked = await blogPosts.findOne({ where: { id, tenantId, deletedAt: IsNull() }, lock: { mode: 'pessimistic_write' } });
          if (!locked) throw new BadRequestException('BlogPost not found.');
          if (file || removeImage) {
            const images = await manager.getRepository(BlogPostImage).find({ where: { blogPostId: id, kind: In(BLOG_DERIVED_IMAGE_KINDS) } });
            previousUrls = [locked.imageUrl, ...images.map((image) => image.url)].filter((url): url is string => !!url);
            previousJobId = locked.imageGenerateJobId;
          }
        }
        const transactional = new BlogPostsService(
          blogPosts, manager.getRepository(BlogPostTag), manager.getRepository(BlogCategory),
          manager.getRepository(BlogTag), manager.getRepository(User), this.blogAccess,
          this.categoriesService, this.tagsService, this.uploadService,
          new BlogPostImagesService(manager.getRepository(BlogPostImage)), this.imageGenerate,
        );
        const result = id
          ? await transactional.update(id, input as BlogPostUpdateInput, user)
          : await transactional.create(input as BlogPostCreateInput, user, blogPostId);
        if (!result) throw new BadRequestException('BlogPost not found.');
        if (file || removeImage) {
          await blogPosts.update(blogPostId, { imageUrl: uploadedUrl, ...resetBlogPostImageGenerateState });
          await manager.getRepository(BlogPostImage).delete({ blogPostId, kind: In(BLOG_DERIVED_IMAGE_KINDS) });
          Object.assign(result, { imageUrl: uploadedUrl, ...resetBlogPostImageGenerateState, images: [], thumbnailUrl: null, seoImageUrl: null, youtubeUrl: null, squareUrl: null, portraitUrl: null, storyUrl: null, landscape43Url: null });
        }
        savedBlog = result;
      });
      committed = true;
    } finally {
      if (!committed && uploadedUrl) await this.imageGenerate.deleteDerivedFiles([uploadedUrl]);
    }
    if (previousJobId) {
      try { await this.imageGenerate.cancelWaitingJob(previousJobId); } catch { /* A stale job cannot publish after the master changes. */ }
    }
    await this.imageGenerate.deleteDerivedFiles(previousUrls);
    return savedBlog!;
  }

  async update(
    id: string,
    input: BlogPostUpdateInput,
    user: User,
  ): Promise<BlogPost | null> {
    const existing = await this.findOne(id, user.activeTenantId);
    if (!existing) return null;
    const activeTenantId = existing.tenantId;
    const patch: Partial<BlogPost> = {};
    if (input.title !== undefined) {
      const title = String(input.title || '').trim();
      if (!title) throw new BadRequestException('Title is required.');
      patch.title = title;
    }
    if (input.slug !== undefined || input.title !== undefined) {
      patch.slug = this.normalizeSlug(
        input.slug,
        patch.title || existing.title,
      );
    }
    if (input.content !== undefined) {
      patch.content = normalizeBlogContent(input.content);
    }
    if (input.imageAlt !== undefined) {
      patch.imageAlt = this.normalizeImageAlt(input.imageAlt);
    }
    if (input.excerpt !== undefined) {
      patch.excerpt = String(input.excerpt || '').trim() || null;
    }
    if (input.blogCategoryId !== undefined) {
      const blogCategoryId = input.blogCategoryId ? String(input.blogCategoryId) : (await this.categoriesService.requireDefault(activeTenantId)).id;
      await this.categoriesService.requireActive(blogCategoryId, activeTenantId);
      patch.blogCategoryId = blogCategoryId;
    }
    if (input.featured !== undefined) {
      patch.featured = input.featured === true;
    }
    if (input.commentsEnabled !== undefined) {
      patch.commentsEnabled = input.commentsEnabled === true;
    }
    if (input.seoTitle !== undefined) {
      patch.seoTitle = String(input.seoTitle || '').trim() || null;
    }
    if (input.seoDescription !== undefined) {
      patch.seoDescription = String(input.seoDescription || '').trim() || null;
    }
    const nextStatus = this.parseStatus(input.status, existing.status);
    const nextPublishedAt =
      input.publishedAt !== undefined
        ? this.parsePublishedAt(input.publishedAt)
        : existing.publishedAt;
    const publishedAtChanged =
      input.publishedAt !== undefined &&
      nextPublishedAt?.getTime() !== existing.publishedAt?.getTime();
    if (nextStatus !== existing.status || publishedAtChanged) {
      this.assertPublishPermission(user, nextStatus, existing.status);
    }
    const schedule = this.resolveSchedule(nextStatus, nextPublishedAt);
    patch.status = schedule.status;
    patch.publishedAt = schedule.publishedAt;
    try {
      await this.blogPostRepository.update(id, patch);
    } catch (err) {
      if (this.isUniqueViolation(err)) {
        throw new BadRequestException('BlogPost slug is already used.');
      }
      throw err;
    }
    if (input.blogTagIds) {
      const tags = await this.tagsService.requireActiveIds(
        input.blogTagIds,
        activeTenantId,
      );
      await this.replaceTags(
        id,
        tags.map((tag) => tag.id),
      );
    }
    return this.findOne(id, activeTenantId);
  }

  private normalizeImageAlt(value: string | null | undefined): string | null {
    const normalized = String(value ?? '').trim();
    if (normalized.length > 500) throw new BadRequestException('Image alt text must be at most 500 characters.');
    return normalized || null;
  }

  async publish(id: string, user: User): Promise<BlogPost | null> {
    const existing = await this.findOne(id, user.activeTenantId);
    if (!existing) return null;
    this.assertPublishPermission(user, 'published', existing.status);
    if (existing.status === 'published') return existing;
    await this.blogPostRepository.update(id, {
      status: 'published',
      publishedAt: new Date(),
    });
    return this.findOne(id, existing.tenantId);
  }

  async unpublish(id: string, user: User): Promise<BlogPost | null> {
    const existing = await this.findOne(id, user.activeTenantId);
    if (!existing) return null;
    this.assertPublishPermission(user, 'draft', existing.status);
    if (existing.status === 'draft' && existing.publishedAt == null) return existing;
    await this.blogPostRepository.update(id, {
      status: 'draft',
      publishedAt: null,
    });
    return this.findOne(id, existing.tenantId);
  }

  async setFeatured(
    id: string,
    featured: boolean,
    tenantId: string | null | undefined,
  ): Promise<BlogPost | null> {
    const existing = await this.findOne(id, tenantId);
    if (!existing) return null;
    if (existing.featured !== featured) {
      await this.blogPostRepository.update(id, { featured });
    }
    return this.findOne(id, existing.tenantId);
  }

  async remove(id: string, tenantId: string | null | undefined): Promise<void> {
    const existing = await this.findOne(id, tenantId);
    if (!existing) return;
    await this.imageGenerate.cancelWaitingJob(existing.imageGenerateJobId);
    if (
      existing.imageGenerateStatus === 'queued' ||
      existing.imageGenerateStatus === 'running'
    ) {
      await this.blogPostRepository.update(id, {
        imageGenerateStatus: 'failed',
        imageGenerateError: 'BlogPost is deleted.',
        imageGenerateJobId: null,
      });
    }
    await this.blogPostRepository.softDelete(id);
  }

  async restore(
    id: string,
    tenantId: string | null | undefined,
  ): Promise<BlogPost | null> {
    const activeTenantId = await this.blogAccess.assertActiveTenant(tenantId);
    const target = await this.blogPostRepository
      .createQueryBuilder('blog')
      .where('blog.id = :id', { id })
      .andWhere('blog.tenantId = :tenantId', { tenantId: activeTenantId })
      .withDeleted()
      .getOne();
    if (!target) return null;
    if (!target.deletedAt) return this.findOne(id, tenantId);
    await this.blogPostRepository.restore(id);
    return this.findOne(id, tenantId);
  }

  async updateBlogPostImage(
    id: string,
    upload: FileUpload,
    tenantId: string | null | undefined,
  ): Promise<BlogPost | null> {
    const existing = await this.findOne(id, tenantId);
    if (!existing) return null;
    const previous = existing.imageUrl;
    const previousDerived = this.imageGenerate.derivedUrls(existing);
    await this.imageGenerate.cancelWaitingJob(existing.imageGenerateJobId);
    const stored = await this.uploadService.saveBlogPostImageFromUpload(
      upload,
      id,
      'blog-image',
    );
    await this.blogPostRepository.update(id, {
      imageUrl: stored.url,
      ...resetBlogPostImageGenerateState,
    });
    await this.blogPostImages.deleteKinds(id, BLOG_DERIVED_IMAGE_KINDS);
    if (previous && previous !== stored.url) {
      try {
        await this.uploadService.deleteStoredUploadByUrl(previous);
      } catch {
        // Keep the new image even if the previous file cannot be removed.
      }
    }
    await this.imageGenerate.deleteDerivedFiles(
      previousDerived.filter((url) => url !== previous),
    );
    return this.findOne(id, tenantId);
  }

  async deleteBlogPostImage(
    id: string,
    tenantId: string | null | undefined,
  ): Promise<BlogPost | null> {
    const existing = await this.findOne(id, tenantId);
    if (!existing) return null;
    const previous = existing.imageUrl;
    const previousDerived = this.imageGenerate.derivedUrls(existing);
    await this.imageGenerate.cancelWaitingJob(existing.imageGenerateJobId);
    await this.blogPostRepository.update(id, {
      imageUrl: null,
      ...resetBlogPostImageGenerateState,
    });
    await this.blogPostImages.deleteKinds(id, BLOG_DERIVED_IMAGE_KINDS);
    if (previous) {
      try {
        await this.uploadService.deleteStoredUploadByUrl(previous);
      } catch {
        // The stored URL is already cleared.
      }
    }
    await this.imageGenerate.deleteDerivedFiles(
      previousDerived.filter((url) => url !== previous),
    );
    return this.findOne(id, tenantId);
  }

  async updateSeoImage(
    id: string,
    upload: FileUpload,
    tenantId: string | null | undefined,
  ): Promise<BlogPost | null> {
    const existing = await this.findOne(id, tenantId);
    if (!existing) return null;
    const previous = existing.seoImageUrl;
    const stored = await this.uploadService.saveBlogPostImageFromUpload(
      upload,
      id,
      'seo',
    );
    await this.blogPostImages.upsert(
      id,
      'seo',
      stored.url,
      BLOG_IMAGE_WIDTH,
      BLOG_IMAGE_HEIGHT,
      stored.sizeBytes,
    );
    if (previous && previous !== stored.url) {
      try {
        await this.uploadService.deleteStoredUploadByUrl(previous);
      } catch {
        // Keep the new image even if the previous file cannot be removed.
      }
    }
    return this.findOne(id, tenantId);
  }

  async deleteSeoImage(
    id: string,
    tenantId: string | null | undefined,
  ): Promise<BlogPost | null> {
    const existing = await this.findOne(id, tenantId);
    if (!existing) return null;
    const previous = existing.seoImageUrl;
    await this.blogPostImages.deleteKinds(id, ['seo']);
    if (previous) {
      try {
        await this.uploadService.deleteStoredUploadByUrl(previous);
      } catch {
        // The stored URL is already cleared.
      }
    }
    return this.findOne(id, tenantId);
  }

  async queueImageGenerate(
    ids: string[],
    tenantId: string | null | undefined,
  ): Promise<{ queuedCount: number; skippedCount: number }> {
    return this.imageGenerate.queueGenerate(ids, tenantId);
  }
}
