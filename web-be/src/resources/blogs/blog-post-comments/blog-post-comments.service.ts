import { normalizePagination } from '../../../common/pagination/pagination.js';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { BlogPostComment } from './entities/blog-post-comment.entity.js';
import { BlogPost } from '../blog-posts/entities/blog-post.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { BlogAccessService } from '../shared/blog-access.service.js';
import {
  BlogPostCommentCreateInput,
  BlogPostCommentPaginationInput,
  BlogPostCommentReplyInput,
  BlogPostCommentUpdateInput,
  PublicBlogPostComment,
  PublicBlogPostCommentThread,
} from './dto/index.js';
import {
  BLOG_POST_COMMENT_BODY_MAX,
  BLOG_POST_COMMENT_EMAIL_MAX,
  BLOG_POST_COMMENT_NAME_MAX,
  BLOG_POST_COMMENT_SORT_FIELDS,
  type BlogPostCommentStatus,
} from './blog-post-comments.constants.js';
import { readBlogPostCommentMaxDepth } from './blog-post-comment-max-depth.js';
import {
  activeRolePermissionCodes,
  isActiveSuperadmin,
} from '../../auth/session-access.js';
import { computeUserFullname } from '../../users/user-fullname.util.js';
import { NotificationsService } from '../../notifications/notifications.service.js';
import {
  NOTIFICATION_SOURCE_BLOG_POST_COMMENT,
  NOTIFICATION_TYPE_COMMENT_RECEIVED,
} from '../../notifications/notifications.constants.js';

@Injectable()
export class BlogPostCommentsService {
  constructor(
    @InjectRepository(BlogPostComment)
    private readonly commentRepository: Repository<BlogPostComment>,
    @InjectRepository(BlogPost)
    private readonly blogPostRepository: Repository<BlogPost>,
    private readonly blogAccess: BlogAccessService,
    private readonly configService: ConfigService,
    private readonly notificationsService: NotificationsService,
  ) {}

  maxDepth(): number {
    return readBlogPostCommentMaxDepth(this.configService);
  }

  private assertPermission(user: User, code: string): void {
    if (isActiveSuperadmin(user)) return;
    if (!activeRolePermissionCodes(user).has(code)) {
      throw new ForbiddenException(
        `Insufficient permissions. Required permissions: ${code}`,
      );
    }
  }

  private async requireTenantId(user: User): Promise<string> {
    return this.blogAccess.assertActiveTenant(user.activeTenantId);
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

  private normalizeEmail(value: string): string {
    const email = this.normalizeText(
      value,
      BLOG_POST_COMMENT_EMAIL_MAX,
      'Email',
    ).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('Email is not valid.');
    }
    return email;
  }

  private adminDisplayName(user: User): string {
    return (
      computeUserFullname(user.firstName, user.lastName) ||
      String(user.username || '').trim() ||
      'Admin'
    );
  }

  private async findPublishedPost(
    tenantId: string,
    slug: string,
  ): Promise<BlogPost | null> {
    const normalizedSlug = String(slug || '').trim();
    if (!normalizedSlug) return null;
    const now = new Date();
    return this.blogPostRepository
      .createQueryBuilder('blog')
      .where('blog.tenantId = :tenantId', { tenantId })
      .andWhere('blog.slug = :slug', { slug: normalizedSlug })
      .andWhere('blog.deletedAt IS NULL')
      .andWhere('blog.status = :status', { status: 'published' })
      .andWhere('(blog.publishedAt IS NULL OR blog.publishedAt <= :now)', { now })
      .getOne();
  }

  private async requireApprovedParent(
    parentId: string,
    tenantId: string,
    blogPostId: string,
  ): Promise<BlogPostComment> {
    const parent = await this.commentRepository.findOne({
      where: { id: parentId, tenantId, blogPostId },
    });
    if (!parent) {
      throw new BadRequestException('The parent comment was not found.');
    }
    if (parent.status !== 'approved') {
      throw new BadRequestException(
        'Replies are allowed only after the parent comment is approved.',
      );
    }
    return parent;
  }

  private assertDepth(nextDepth: number): void {
    if (nextDepth > this.maxDepth()) {
      throw new BadRequestException('This reply exceeds the maximum comment depth.');
    }
  }

  private async hydrateAdminRows(
    rows: BlogPostComment[],
  ): Promise<BlogPostComment[]> {
    if (!rows.length) return rows;
    const postIds = [...new Set(rows.map((row) => row.blogPostId))];
    const parentIds = [
      ...new Set(rows.map((row) => row.parentId).filter(Boolean) as string[]),
    ];
    const posts = await this.blogPostRepository.find({
      where: { id: In(postIds) },
      withDeleted: true,
      select: { id: true, title: true, slug: true },
    });
    const parents = parentIds.length
      ? await this.commentRepository.find({
          where: { id: In(parentIds) },
          withDeleted: true,
          select: { id: true, authorName: true },
        })
      : [];
    const postMap = new Map(posts.map((post) => [post.id, post]));
    const parentMap = new Map(parents.map((parent) => [parent.id, parent]));
    for (const row of rows) {
      const post = postMap.get(row.blogPostId);
      row.postTitle = post?.title ?? null;
      row.postSlug = post?.slug ?? null;
      row.parentAuthorName = row.parentId
        ? parentMap.get(row.parentId)?.authorName ?? null
        : null;
    }
    return rows;
  }

  private isPubliclyVisible(
    comment: BlogPostComment,
    byId: Map<string, BlogPostComment>,
  ): boolean {
    let current: BlogPostComment | undefined = comment;
    const seen = new Set<string>();
    while (current) {
      if (seen.has(current.id)) return false;
      seen.add(current.id);
      if (current.deletedAt || current.status !== 'approved') return false;
      if (!current.parentId) return true;
      current = byId.get(current.parentId);
      if (!current) return false;
    }
    return false;
  }

  private buildPublicTree(rows: BlogPostComment[]): PublicBlogPostComment[] {
    const nodes = new Map<string, PublicBlogPostComment>();
    for (const row of rows) {
      nodes.set(row.id, {
        id: row.id,
        parentId: row.parentId,
        authorName: row.authorName,
        body: row.body,
        createdAt: row.createdAt,
        depth: row.depth,
        children: [],
      });
    }
    const roots: PublicBlogPostComment[] = [];
    const sorted = [...rows].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );
    for (const row of sorted) {
      const node = nodes.get(row.id);
      if (!node) continue;
      if (row.parentId && nodes.has(row.parentId)) {
        nodes.get(row.parentId)!.children.push(node);
      } else if (!row.parentId) {
        roots.push(node);
      }
    }
    return roots;
  }

  async findPublicByPostSlug(
    tenantCode: string,
    slug: string,
  ): Promise<PublicBlogPostCommentThread | null> {
    const tenantId = await this.blogAccess.findActiveTenantIdByCode(tenantCode);
    if (!tenantId) return null;
    const post = await this.findPublishedPost(tenantId, slug);
    if (!post) return null;
    const rows = await this.commentRepository.find({
      where: { tenantId, blogPostId: post.id },
      withDeleted: true,
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    const visible = rows.filter((row) => this.isPubliclyVisible(row, byId));
    return {
      commentsEnabled: post.commentsEnabled !== false,
      maxDepth: this.maxDepth(),
      comments: this.buildPublicTree(visible),
    };
  }

  async createFromPublic(
    input: BlogPostCommentCreateInput,
    ipAddress: string | null,
  ): Promise<BlogPostComment> {
    if (String(input.companyWebsite || '').trim()) {
      throw new BadRequestException('Unable to submit this form at the moment.');
    }
    const tenantId = await this.blogAccess.findActiveTenantIdByCode(
      input.tenantCode,
    );
    if (!tenantId) {
      throw new BadRequestException('Unable to submit this form at the moment.');
    }
    const post = await this.findPublishedPost(tenantId, input.postSlug);
    if (!post) {
      throw new BadRequestException('Unable to submit this form at the moment.');
    }
    if (post.commentsEnabled === false) {
      throw new BadRequestException('Comments are closed for this post.');
    }
    const authorName = this.normalizeText(
      input.authorName,
      BLOG_POST_COMMENT_NAME_MAX,
      'Name',
    );
    const authorEmail = this.normalizeEmail(input.authorEmail);
    const body = this.normalizeText(
      input.body,
      BLOG_POST_COMMENT_BODY_MAX,
      'Comment',
    );
    let parentId: string | null = null;
    let depth = 1;
    if (input.parentId) {
      const parent = await this.requireApprovedParent(
        input.parentId,
        tenantId,
        post.id,
      );
      parentId = parent.id;
      depth = parent.depth + 1;
      this.assertDepth(depth);
    }
    const row = this.commentRepository.create({
      tenantId,
      blogPostId: post.id,
      parentId,
      authorUserId: null,
      authorName,
      authorEmail,
      body,
      status: 'pending',
      depth,
      ipAddress,
    });
    return this.commentRepository.manager.transaction(async (manager) => {
      const saved = await manager.save(row);
      await this.notificationsService.createForPermissionRecipients(manager, {
        tenantId,
        permissionCode: 'blog_post_comments.read',
        type: NOTIFICATION_TYPE_COMMENT_RECEIVED,
        title: authorName,
        body: this.commentExcerpt(body),
        sourceType: NOTIFICATION_SOURCE_BLOG_POST_COMMENT,
        sourceId: saved.id,
        actionPath: `/blog-post-comments/${saved.id}`,
      });
      return saved;
    });
  }

  private commentExcerpt(body: string): string {
    const text = body.replace(/\s+/g, ' ').trim();
    if (text.length <= 160) return text;
    return `${text.slice(0, 157)}...`;
  }

  async findAllPaginated(
    user: User,
    input?: BlogPostCommentPaginationInput,
  ) {
    this.assertPermission(user, 'blog_post_comments.read');
    const tenantId = await this.requireTenantId(user);
    const { page, limit } = normalizePagination(input?.page, input?.limit);
    const isDeleted = input?.isDeleted === true;
    const sortBy = BLOG_POST_COMMENT_SORT_FIELDS.includes(
      (input?.sortBy || 'createdAt') as (typeof BLOG_POST_COMMENT_SORT_FIELDS)[number],
    )
      ? input?.sortBy || 'createdAt'
      : 'createdAt';
    const descending = input?.descending !== false;
    const qb = this.commentRepository
      .createQueryBuilder('comment')
      .where('comment.tenantId = :tenantId', { tenantId });
    if (isDeleted) {
      qb.withDeleted().andWhere('comment.deletedAt IS NOT NULL');
    } else {
      qb.andWhere('comment.deletedAt IS NULL');
    }
    if (input?.status) {
      qb.andWhere('comment.status = :status', { status: input.status });
    }
    const search = String(input?.search || '').trim();
    if (search) {
      qb.leftJoin(BlogPost, 'post', 'post.id = comment.blogPostId');
      qb.andWhere(
        `(comment.authorName ILIKE :search OR comment.authorEmail ILIKE :search OR comment.body ILIKE :search OR post.title ILIKE :search)`,
        { search: `%${search}%` },
      );
    }
    const total = await qb.getCount();
    const data = await qb
      .orderBy(`comment.${sortBy}`, descending ? 'DESC' : 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();
    await this.hydrateAdminRows(data);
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

  private async loadAdmin(
    tenantId: string,
    id: string,
  ): Promise<BlogPostComment | null> {
    const row = await this.commentRepository.findOne({
      where: { id, tenantId },
      withDeleted: true,
    });
    if (!row) return null;
    const [hydrated] = await this.hydrateAdminRows([row]);
    return hydrated;
  }

  async findOne(user: User, id: string): Promise<BlogPostComment | null> {
    this.assertPermission(user, 'blog_post_comments.read');
    const tenantId = await this.requireTenantId(user);
    const row = await this.loadAdmin(tenantId, id);
    if (row) {
      await this.notificationsService.markReadBySource(
        user.id,
        NOTIFICATION_SOURCE_BLOG_POST_COMMENT,
        row.id,
      );
    }
    return row;
  }

  async update(
    user: User,
    input: BlogPostCommentUpdateInput,
  ): Promise<BlogPostComment> {
    this.assertPermission(user, 'blog_post_comments.update');
    const tenantId = await this.requireTenantId(user);
    const row = await this.commentRepository.findOne({
      where: { id: input.id, tenantId },
    });
    if (!row) throw new NotFoundException('Comment was not found.');
    row.body = this.normalizeText(
      input.body,
      BLOG_POST_COMMENT_BODY_MAX,
      'Comment',
    );
    await this.commentRepository.save(row);
    return (await this.loadAdmin(tenantId, row.id))!;
  }

  async approve(
    user: User,
    id: string,
    approved: boolean,
  ): Promise<BlogPostComment> {
    this.assertPermission(user, 'blog_post_comments.approve');
    const tenantId = await this.requireTenantId(user);
    const row = await this.commentRepository.findOne({
      where: { id, tenantId },
    });
    if (!row) throw new NotFoundException('Comment was not found.');
    const status: BlogPostCommentStatus = approved ? 'approved' : 'pending';
    if (row.status !== status) {
      row.status = status;
      await this.commentRepository.save(row);
    }
    return (await this.loadAdmin(tenantId, row.id))!;
  }

  async reply(
    user: User,
    input: BlogPostCommentReplyInput,
  ): Promise<BlogPostComment> {
    this.assertPermission(user, 'blog_post_comments.reply');
    const tenantId = await this.requireTenantId(user);
    const parent = await this.commentRepository.findOne({
      where: { id: input.parentId, tenantId },
    });
    if (!parent) throw new NotFoundException('Comment was not found.');
    if (parent.status !== 'approved') {
      throw new BadRequestException(
        'Replies are allowed only after the parent comment is approved.',
      );
    }
    const depth = parent.depth + 1;
    this.assertDepth(depth);
    const body = this.normalizeText(
      input.body,
      BLOG_POST_COMMENT_BODY_MAX,
      'Reply',
    );
    const row = this.commentRepository.create({
      tenantId,
      blogPostId: parent.blogPostId,
      parentId: parent.id,
      authorUserId: user.id,
      authorName: this.adminDisplayName(user),
      authorEmail: this.normalizeEmail(user.email),
      body,
      status: 'approved',
      depth,
      ipAddress: null,
    });
    const saved = await this.commentRepository.save(row);
    return (await this.loadAdmin(tenantId, saved.id))!;
  }

  async remove(user: User, id: string): Promise<boolean> {
    this.assertPermission(user, 'blog_post_comments.delete');
    const tenantId = await this.requireTenantId(user);
    const row = await this.commentRepository.findOne({
      where: { id, tenantId },
    });
    if (!row) return false;
    await this.commentRepository.manager.transaction(async (manager) => {
      await manager.softDelete(BlogPostComment, { id, tenantId });
      await this.notificationsService.deleteBySource(
        NOTIFICATION_SOURCE_BLOG_POST_COMMENT,
        id,
        manager,
      );
    });
    return true;
  }

  async restore(user: User, id: string): Promise<BlogPostComment | null> {
    this.assertPermission(user, 'blog_post_comments.restore');
    const tenantId = await this.requireTenantId(user);
    const row = await this.commentRepository.findOne({
      where: { id, tenantId },
      withDeleted: true,
    });
    if (!row) return null;
    if (!row.deletedAt) return this.loadAdmin(tenantId, id);
    await this.commentRepository.restore({ id, tenantId });
    return this.loadAdmin(tenantId, id);
  }

  async forceDelete(user: User, id: string): Promise<boolean> {
    this.assertPermission(user, 'blog_post_comments.force_delete');
    const tenantId = await this.requireTenantId(user);
    const row = await this.commentRepository.findOne({
      where: { id, tenantId },
      withDeleted: true,
    });
    if (!row) throw new NotFoundException('Comment was not found.');
    if (!row.deletedAt) {
      throw new BadRequestException(
        'Permanent delete is allowed only for comments that are already in trash.',
      );
    }
    const deletedIds = [row.id];
    await this.collectDescendantIds(row.id, tenantId, deletedIds);
    await this.commentRepository.manager.transaction(async (manager) => {
      await this.forceDeleteDescendants(row.id, tenantId, manager);
      await manager.delete(BlogPostComment, { id: row.id, tenantId });
      await this.notificationsService.deleteBySources(
        NOTIFICATION_SOURCE_BLOG_POST_COMMENT,
        deletedIds,
        manager,
      );
    });
    return true;
  }

  private async collectDescendantIds(
    parentId: string,
    tenantId: string,
    ids: string[],
  ): Promise<void> {
    const children = await this.commentRepository.find({
      where: { parentId, tenantId },
      withDeleted: true,
      select: { id: true },
    });
    for (const child of children) {
      ids.push(child.id);
      await this.collectDescendantIds(child.id, tenantId, ids);
    }
  }

  private async forceDeleteDescendants(
    parentId: string,
    tenantId: string,
    manager: Repository<BlogPostComment>['manager'],
  ): Promise<void> {
    const children = await manager.find(BlogPostComment, {
      where: { parentId, tenantId },
      withDeleted: true,
      select: { id: true },
    });
    for (const child of children) {
      await this.forceDeleteDescendants(child.id, tenantId, manager);
      await manager.delete(BlogPostComment, { id: child.id, tenantId });
    }
  }
}
