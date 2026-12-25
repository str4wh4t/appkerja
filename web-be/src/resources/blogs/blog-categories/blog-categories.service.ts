import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { BlogCategory } from './entities/blog-category.entity.js';
import { BlogAccessService } from '../shared/blog-access.service.js';
import {
  BLOG_CATEGORY_NAME_MAX,
  BLOG_CATEGORY_SLUG_MAX,
} from './blog-categories.constants.js';
import { BLOG_SLUG_PATTERN, slugifyBlogValue } from '../shared/blog-slug.constants.js';
import type {
  BlogCategoryCreateInput,
  BlogCategoryUpdateInput,
} from './dto/index.js';

@Injectable()
export class BlogCategoriesService {
  constructor(
    @InjectRepository(BlogCategory)
    private readonly categoryRepository: Repository<BlogCategory>,
    private readonly blogAccess: BlogAccessService,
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

  private async lockTree(manager: EntityManager, tenantId: string): Promise<void> {
    await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`blog-category-tree:${tenantId}`]);
  }

  private async validateParent(manager: EntityManager, tenantId: string, parentId: string | null, id?: string): Promise<void> {
    if (!parentId) return;
    const parents = await manager.query(
      `WITH RECURSIVE ancestors AS (
         SELECT id, "parentId", ARRAY[id] AS path FROM blog_categories
           WHERE id = $1 AND "tenantId" = $2
         UNION ALL
         SELECT c.id, c."parentId", a.path || c.id FROM blog_categories c
           JOIN ancestors a ON c.id = a."parentId"
           WHERE c."tenantId" = $2 AND NOT c.id = ANY(a.path)
       ) SELECT id FROM ancestors`,
      [parentId, tenantId],
    ) as Array<{ id: string }>;
    if (!parents.length) throw new BadRequestException('Parent category not found.');
    if (id && parents.some((parent) => parent.id === id)) {
      throw new BadRequestException('A category cannot be its own parent or descendant.');
    }
  }

  async requireDefault(tenantId: string): Promise<BlogCategory> {
    const row = await this.categoryRepository.findOne({ where: { tenantId, isDefault: true } });
    if (!row) throw new BadRequestException('Default category Articles is not available.');
    return row;
  }

  async findOne(
    id: string,
    tenantId: string | null | undefined,
  ): Promise<BlogCategory | null> {
    const activeTenantId = await this.blogAccess.assertActiveTenant(tenantId);
    return this.categoryRepository.findOne({
      where: {
        id,
        tenantId: activeTenantId,
      },
    });
  }

  async findAllPaginated(
    tenantId: string | null | undefined,
    page = 1,
    limit = 10,
    search?: string,
    sortBy = 'createdAt',
    descending = true,
  ) {
    const activeTenantId = await this.blogAccess.assertActiveTenant(tenantId);
    const skip = (page - 1) * limit;
    const qb = this.categoryRepository.createQueryBuilder('category');
    qb.where('category.tenantId = :tenantId', { tenantId: activeTenantId });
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
    const activeTenantId = await this.blogAccess.assertActiveTenant(tenantId);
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
    if (slug === 'articles') {
      throw new BadRequestException(
        'The slug "articles" is reserved for the default category.',
      );
    }
    try {
      return await this.categoryRepository.manager.transaction(async (manager) => {
        await this.lockTree(manager, activeTenantId);
        const parentId = input.parentId || null;
        await this.validateParent(manager, activeTenantId, parentId);
        return manager.getRepository(BlogCategory).save({
          tenantId: activeTenantId, name, slug, parentId, isDefault: false,
          description: String(input.description || '').trim() || null,
        });
      });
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
    const activeTenantId = await this.blogAccess.assertActiveTenant(tenantId);
    return this.categoryRepository.manager.transaction(async (manager) => {
    await this.lockTree(manager, activeTenantId);
    const repo = manager.getRepository(BlogCategory);
    const existing = await repo.findOne({ where: { id, tenantId: activeTenantId } });
    if (!existing) return null;
    if (existing.isDefault) throw new BadRequestException('The default category cannot be changed.');
    const patch: Partial<BlogCategory> = {};
    if (input.parentId !== undefined) {
      patch.parentId = input.parentId || null;
      await this.validateParent(manager, activeTenantId, patch.parentId, id);
    }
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
      if (patch.slug === 'articles') {
        throw new BadRequestException(
          'The slug "articles" is reserved for the default category.',
        );
      }
    }
    if (input.description !== undefined) {
      patch.description = String(input.description || '').trim() || null;
    }
    try {
      await repo.update(id, patch);
    } catch (err) {
      if (this.isUniqueViolation(err)) {
        throw new BadRequestException('Category slug is already used.');
      }
      throw err;
    }
    return repo.findOne({ where: { id, tenantId: activeTenantId } });
    });
  }

  async remove(id: string, tenantId: string | null | undefined): Promise<void> {
    const activeTenantId = await this.blogAccess.assertActiveTenant(tenantId);
    await this.categoryRepository.manager.transaction(async (manager) => {
      await this.lockTree(manager, activeTenantId);
      const repo = manager.getRepository(BlogCategory);
      const existing = await repo.findOne({ where: { id, tenantId: activeTenantId } });
      if (!existing) throw new NotFoundException('Category not found.');
      if (existing.isDefault) throw new BadRequestException('The default category cannot be deleted.');
      const fallback = await repo.findOne({ where: { tenantId: activeTenantId, isDefault: true } });
      if (!fallback) throw new BadRequestException('Default category Articles is not available.');
      await manager.query('UPDATE blog_posts SET "blogCategoryId" = $1 WHERE "tenantId" = $2 AND "blogCategoryId" = $3', [fallback.id, activeTenantId, id]);
      await repo.update({ tenantId: activeTenantId, parentId: id }, { parentId: existing.parentId || fallback.id });
      await repo.delete({ id, tenantId: activeTenantId });
    });
  }

  async requireActive(
    id: string,
    tenantId: string,
  ): Promise<BlogCategory> {
    const row = await this.categoryRepository.findOne({
      where: { id, tenantId },
    });
    if (!row) {
      throw new NotFoundException('Category not found.');
    }
    return row;
  }
}
