import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import { BlogTag } from './entities/blog-tag.entity.js';
import { BlogsAccessService } from './blogs-access.service.js';
import {
  BLOG_SLUG_PATTERN,
  BLOG_TAG_NAME_MAX,
  BLOG_TAG_SLUG_MAX,
  slugifyBlogValue,
} from './blogs.constants.js';
import type { BlogTagCreateInput, BlogTagUpdateInput } from './dto/index.js';

@Injectable()
export class BlogTagsService {
  constructor(
    @InjectRepository(BlogTag)
    private readonly tagRepository: Repository<BlogTag>,
    private readonly blogsAccess: BlogsAccessService,
  ) {}

  private isUniqueViolation(err: unknown): boolean {
    const code =
      (err as { code?: string; driverError?: { code?: string } })?.code ||
      (err as { driverError?: { code?: string } })?.driverError?.code;
    return code === '23505';
  }

  private normalizeSlug(raw: string | undefined, fallbackName: string): string {
    const source = String(raw || '').trim() || fallbackName;
    const slug = slugifyBlogValue(source, BLOG_TAG_SLUG_MAX);
    if (!slug || !BLOG_SLUG_PATTERN.test(slug)) {
      throw new BadRequestException(
        'Slug may contain only lowercase letters, numbers, and hyphens.',
      );
    }
    return slug;
  }

  async findOne(
    id: string,
    tenantId: string | null | undefined,
    isDeleted = false,
  ): Promise<BlogTag | null> {
    const activeTenantId = await this.blogsAccess.assertDefaultTenant(tenantId);
    return this.tagRepository.findOne({
      where: {
        id,
        tenantId: activeTenantId,
        deletedAt: isDeleted ? Not(IsNull()) : IsNull(),
      },
      ...(isDeleted ? { withDeleted: true } : {}),
    });
  }

  async findAllPaginated(
    tenantId: string | null | undefined,
    page = 1,
    limit = 10,
    search?: string,
    sortBy = 'createdAt',
    descending = true,
    isDeleted = false,
  ) {
    const activeTenantId = await this.blogsAccess.assertDefaultTenant(tenantId);
    const skip = (page - 1) * limit;
    const qb = this.tagRepository.createQueryBuilder('tag');
    if (isDeleted) {
      qb.withDeleted().where('tag.deletedAt IS NOT NULL');
    } else {
      qb.where('tag.deletedAt IS NULL');
    }
    qb.andWhere('tag.tenantId = :tenantId', { tenantId: activeTenantId });
    if (search) {
      qb.andWhere('(tag.name ILIKE :search OR tag.slug ILIKE :search)', {
        search: `%${search}%`,
      });
    }
    const allowedSortFields = ['createdAt', 'updatedAt', 'name', 'slug'];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const total = await qb.getCount();
    const data = await qb
      .orderBy(`tag.${sortField}`, descending ? 'DESC' : 'ASC')
      .skip(skip)
      .take(limit)
      .getMany();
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

  async create(
    input: BlogTagCreateInput,
    tenantId: string | null | undefined,
  ): Promise<BlogTag> {
    const activeTenantId = await this.blogsAccess.assertDefaultTenant(tenantId);
    const name = String(input.name || '').trim();
    if (!name) throw new BadRequestException('Name is required.');
    if (name.length > BLOG_TAG_NAME_MAX) {
      throw new BadRequestException(
        `Name must be at most ${BLOG_TAG_NAME_MAX} characters.`,
      );
    }
    const slug = this.normalizeSlug(input.slug, name);
    const row = this.tagRepository.create({
      tenantId: activeTenantId,
      name,
      slug,
    });
    try {
      return await this.tagRepository.save(row);
    } catch (err) {
      if (this.isUniqueViolation(err)) {
        throw new BadRequestException('Tag slug is already used.');
      }
      throw err;
    }
  }

  async update(
    id: string,
    input: BlogTagUpdateInput,
    tenantId: string | null | undefined,
  ): Promise<BlogTag | null> {
    const existing = await this.findOne(id, tenantId);
    if (!existing) return null;
    const patch: Partial<BlogTag> = {};
    if (input.name !== undefined) {
      const name = String(input.name || '').trim();
      if (!name) throw new BadRequestException('Name is required.');
      patch.name = name;
    }
    if (input.slug !== undefined || input.name !== undefined) {
      patch.slug = this.normalizeSlug(input.slug, patch.name || existing.name);
    }
    try {
      await this.tagRepository.update(id, patch);
    } catch (err) {
      if (this.isUniqueViolation(err)) {
        throw new BadRequestException('Tag slug is already used.');
      }
      throw err;
    }
    return this.findOne(id, tenantId);
  }

  async remove(id: string, tenantId: string | null | undefined): Promise<void> {
    const existing = await this.findOne(id, tenantId);
    if (!existing) return;
    await this.tagRepository.softDelete(id);
  }

  async restore(
    id: string,
    tenantId: string | null | undefined,
  ): Promise<BlogTag | null> {
    const activeTenantId = await this.blogsAccess.assertDefaultTenant(tenantId);
    const target = await this.tagRepository
      .createQueryBuilder('tag')
      .where('tag.id = :id', { id })
      .andWhere('tag.tenantId = :tenantId', { tenantId: activeTenantId })
      .withDeleted()
      .getOne();
    if (!target) return null;
    if (!target.deletedAt) return this.findOne(id, tenantId);
    await this.tagRepository.restore(id);
    return this.findOne(id, tenantId);
  }

  async requireActiveIds(ids: string[], tenantId: string): Promise<BlogTag[]> {
    const unique = [...new Set(ids.map((id) => String(id || '').trim()).filter(Boolean))];
    if (unique.length === 0) return [];
    const rows = await this.tagRepository.find({
      where: { id: In(unique), tenantId, deletedAt: IsNull() },
    });
    if (rows.length !== unique.length) {
      throw new BadRequestException('One or more tags were not found.');
    }
    return rows;
  }
}
