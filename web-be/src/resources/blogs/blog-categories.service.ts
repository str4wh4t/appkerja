import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { BlogCategory } from './entities/blog-category.entity.js';
import { BlogsAccessService } from './blogs-access.service.js';
import {
  BLOG_CATEGORY_NAME_MAX,
  BLOG_CATEGORY_SLUG_MAX,
  BLOG_SLUG_PATTERN,
  slugifyBlogValue,
} from './blogs.constants.js';
import type {
  BlogCategoryCreateInput,
  BlogCategoryUpdateInput,
} from './dto/index.js';

@Injectable()
export class BlogCategoriesService {
  constructor(
    @InjectRepository(BlogCategory)
    private readonly categoryRepository: Repository<BlogCategory>,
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
    const slug = slugifyBlogValue(source, BLOG_CATEGORY_SLUG_MAX);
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
  ): Promise<BlogCategory | null> {
    const activeTenantId = await this.blogsAccess.assertDefaultTenant(tenantId);
    return this.categoryRepository.findOne({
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
    const qb = this.categoryRepository.createQueryBuilder('category');
    if (isDeleted) {
      qb.withDeleted().where('category.deletedAt IS NOT NULL');
    } else {
      qb.where('category.deletedAt IS NULL');
    }
    qb.andWhere('category.tenantId = :tenantId', { tenantId: activeTenantId });
    if (search) {
      qb.andWhere(
        '(category.name ILIKE :search OR category.slug ILIKE :search OR category.description ILIKE :search)',
        { search: `%${search}%` },
      );
    }
    const allowedSortFields = ['createdAt', 'updatedAt', 'name', 'slug'];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const total = await qb.getCount();
    const data = await qb
      .orderBy(`category.${sortField}`, descending ? 'DESC' : 'ASC')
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
    input: BlogCategoryCreateInput,
    tenantId: string | null | undefined,
  ): Promise<BlogCategory> {
    const activeTenantId = await this.blogsAccess.assertDefaultTenant(tenantId);
    const name = String(input.name || '').trim();
    if (!name) {
      throw new BadRequestException('Name is required.');
    }
    if (name.length > BLOG_CATEGORY_NAME_MAX) {
      throw new BadRequestException(
        `Name must be at most ${BLOG_CATEGORY_NAME_MAX} characters.`,
      );
    }
    const slug = this.normalizeSlug(input.slug, name);
    const row = this.categoryRepository.create({
      tenantId: activeTenantId,
      name,
      slug,
      description: String(input.description || '').trim() || null,
    });
    try {
      return await this.categoryRepository.save(row);
    } catch (err) {
      if (this.isUniqueViolation(err)) {
        throw new BadRequestException('Category slug is already used.');
      }
      throw err;
    }
  }

  async update(
    id: string,
    input: BlogCategoryUpdateInput,
    tenantId: string | null | undefined,
  ): Promise<BlogCategory | null> {
    const existing = await this.findOne(id, tenantId);
    if (!existing) return null;
    const patch: Partial<BlogCategory> = {};
    if (input.name !== undefined) {
      const name = String(input.name || '').trim();
      if (!name) throw new BadRequestException('Name is required.');
      patch.name = name;
    }
    if (input.slug !== undefined || input.name !== undefined) {
      patch.slug = this.normalizeSlug(
        input.slug,
        patch.name || existing.name,
      );
    }
    if (input.description !== undefined) {
      patch.description = String(input.description || '').trim() || null;
    }
    try {
      await this.categoryRepository.update(id, patch);
    } catch (err) {
      if (this.isUniqueViolation(err)) {
        throw new BadRequestException('Category slug is already used.');
      }
      throw err;
    }
    return this.findOne(id, tenantId);
  }

  async remove(id: string, tenantId: string | null | undefined): Promise<void> {
    const existing = await this.findOne(id, tenantId);
    if (!existing) return;
    await this.categoryRepository.softDelete(id);
  }

  async restore(
    id: string,
    tenantId: string | null | undefined,
  ): Promise<BlogCategory | null> {
    const activeTenantId = await this.blogsAccess.assertDefaultTenant(tenantId);
    const target = await this.categoryRepository
      .createQueryBuilder('category')
      .where('category.id = :id', { id })
      .andWhere('category.tenantId = :tenantId', { tenantId: activeTenantId })
      .withDeleted()
      .getOne();
    if (!target) return null;
    if (!target.deletedAt) return this.findOne(id, tenantId);
    await this.categoryRepository.restore(id);
    return this.findOne(id, tenantId);
  }

  async requireActive(
    id: string,
    tenantId: string,
  ): Promise<BlogCategory> {
    const row = await this.categoryRepository.findOne({
      where: { id, tenantId, deletedAt: IsNull() },
    });
    if (!row) {
      throw new NotFoundException('Category not found.');
    }
    return row;
  }
}
