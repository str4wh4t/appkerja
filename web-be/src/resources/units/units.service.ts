import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, Not } from 'typeorm';
import { Unit } from './entities/unit.entity.js';
import { assertNoForeignKeyViolation } from '../../common/assert-no-foreign-key-violation.js';

@Injectable()
export class UnitsService {
  constructor(
    @InjectRepository(Unit)
    private readonly unitRepository: Repository<Unit>,
  ) {}

  private normalizeTenantId(tenantId?: string | null): string | null {
    if (!tenantId) return null;
    const normalized = String(tenantId).trim();
    return normalized.length > 0 ? normalized : null;
  }

  private normalizeScopeUnitId(scopeUnitId?: string | null): string | null {
    if (!scopeUnitId) return null;
    const normalized = String(scopeUnitId).trim();
    return normalized.length > 0 ? normalized : null;
  }

  /** Role berscope hanya boleh menyentuh unit sesi, bukan anak atau induknya. */
  private assertSessionUnit(id: string, scopeUnitId?: string | null): void {
    const scope = this.normalizeScopeUnitId(scopeUnitId);
    if (scope && scope !== id) {
      throw new ForbiddenException('Unit ini di luar unit sesi aktif.');
    }
  }

  async findAll(
    tenantId?: string | null,
    scopeUnitId?: string | null,
  ): Promise<Unit[]> {
    const activeTenantId = this.normalizeTenantId(tenantId);
    const scope = this.normalizeScopeUnitId(scopeUnitId);
    return this.unitRepository.find({
      where: {
        deletedAt: IsNull(),
        ...(activeTenantId ? { tenantId: activeTenantId } : {}),
        ...(scope ? { id: scope } : {}),
      },
      order: { code: 'ASC' },
    });
  }

  async findOne(
    id: string,
    tenantId?: string | null,
    isDeleted = false,
    scopeUnitId?: string | null,
  ): Promise<Unit | null> {
    const scope = this.normalizeScopeUnitId(scopeUnitId);
    if (scope && scope !== id) {
      return null;
    }
    const activeTenantId = this.normalizeTenantId(tenantId);
    return this.unitRepository.findOne({
      where: {
        id,
        deletedAt: isDeleted ? Not(IsNull()) : IsNull(),
        ...(activeTenantId ? { tenantId: activeTenantId } : {}),
      },
      ...(isDeleted ? { withDeleted: true } : {}),
    });
  }

  async findByCode(
    code: string,
    tenantId?: string | null,
    isDeleted = false,
    scopeUnitId?: string | null,
  ): Promise<Unit | null> {
    const activeTenantId = this.normalizeTenantId(tenantId);
    const scope = this.normalizeScopeUnitId(scopeUnitId);
    const unit = await this.unitRepository.findOne({
      where: {
        code,
        deletedAt: isDeleted ? Not(IsNull()) : IsNull(),
        ...(activeTenantId ? { tenantId: activeTenantId } : {}),
      },
      ...(isDeleted ? { withDeleted: true } : {}),
    });
    if (!unit) return null;
    if (scope && unit.id !== scope) return null;
    return unit;
  }

  async findDescendants(
    id: string,
    tenantId?: string | null,
    isDeleted = false,
    scopeUnitId?: string | null,
  ): Promise<Unit[]> {
    if (this.normalizeScopeUnitId(scopeUnitId)) {
      return [];
    }
    const activeTenantId = this.normalizeTenantId(tenantId);
    // One level only: direct children where parentId = id
    return this.unitRepository.find({
      where: {
        parentId: id,
        deletedAt: isDeleted ? Not(IsNull()) : IsNull(),
        ...(activeTenantId ? { tenantId: activeTenantId } : {}),
      },
      ...(isDeleted ? { withDeleted: true } : {}),
      order: { code: 'ASC' },
    });
  }

  async findAncestors(
    id: string,
    tenantId?: string | null,
    isDeleted = false,
    scopeUnitId?: string | null,
  ): Promise<Unit | null> {
    if (this.normalizeScopeUnitId(scopeUnitId)) {
      return null;
    }
    const activeTenantId = this.normalizeTenantId(tenantId);
    // One level only: direct parent only
    const unit = await this.unitRepository.findOne({
      where: {
        id,
        deletedAt: isDeleted ? Not(IsNull()) : IsNull(),
        ...(activeTenantId ? { tenantId: activeTenantId } : {}),
      },
      select: ['id', 'parentId'],
      ...(isDeleted ? { withDeleted: true } : {}),
    });

    if (!unit?.parentId) return null;

    const parent = await this.unitRepository.findOne({
      where: {
        id: unit.parentId,
        deletedAt: isDeleted ? Not(IsNull()) : IsNull(),
        ...(activeTenantId ? { tenantId: activeTenantId } : {}),
      },
      ...(isDeleted ? { withDeleted: true } : {}),
      order: { code: 'ASC' },
    });

    return parent ? parent : null;
  }

  async create(
    unitData: Partial<Unit>,
    tenantId?: string | null,
    scopeUnitId?: string | null,
  ): Promise<Unit> {
    if (this.normalizeScopeUnitId(scopeUnitId)) {
      throw new ForbiddenException(
        'Role dengan unit scope tidak dapat membuat unit lain.',
      );
    }
    const tid = this.normalizeTenantId(tenantId);
    if (!tid) {
      throw new BadRequestException(
        'Tenant aktif wajib untuk membuat unit.',
      );
    }
    const { tenantId: _drop, ...rest } = unitData as Partial<Unit> & {
      tenantId?: string;
    };
    if (rest.parentId) {
      const parent = await this.findOne(rest.parentId, tid);
      if (!parent) {
        throw new BadRequestException(
          'parentId bukan unit pada tenant yang sedang aktif',
        );
      }
    }
    const unit = this.unitRepository.create({
      ...rest,
      tenantId: tid,
    });
    return this.unitRepository.save(unit);
  }

  async update(
    id: string,
    unitData: Partial<Unit>,
    tenantId?: string | null,
    scopeUnitId?: string | null,
  ): Promise<Unit | null> {
    this.assertSessionUnit(id, scopeUnitId);
    const existing = await this.findOne(id, tenantId);
    if (!existing) {
      return null;
    }
    const patch = { ...unitData } as Partial<Unit>;
    delete (patch as { tenantId?: string }).tenantId;
    if (patch.parentId) {
      if (patch.parentId === id) {
        throw new BadRequestException('Unit tidak boleh menjadi induk dirinya sendiri');
      }
      const parent = await this.findOne(patch.parentId, tenantId);
      if (!parent) {
        throw new BadRequestException(
          'parentId bukan unit pada tenant yang sedang aktif',
        );
      }
    }
    await this.unitRepository.update(id, patch);
    return this.findOne(id, tenantId);
  }

  async remove(
    id: string,
    tenantId?: string | null,
    scopeUnitId?: string | null,
  ): Promise<void> {
    this.assertSessionUnit(id, scopeUnitId);
    const existing = await this.findOne(id, tenantId);
    if (!existing) {
      return;
    }
    // Untuk resource dengan kolom status boolean, nonaktifkan dulu sebelum soft delete.
    if (existing.isActive) {
      await this.unitRepository.update(id, { isActive: false });
    }
    await this.unitRepository.softDelete(id);
  }

  async restore(
    id: string,
    tenantId?: string | null,
    scopeUnitId?: string | null,
  ): Promise<Unit | null> {
    this.assertSessionUnit(id, scopeUnitId);
    const activeTenantId = this.normalizeTenantId(tenantId);
    const qb = this.unitRepository
      .createQueryBuilder('unit')
      .where('unit.id = :id', { id })
      .withDeleted();
    if (activeTenantId) {
      qb.andWhere('unit.tenantId = :tenantId', { tenantId: activeTenantId });
    }
    const target = await qb.getOne();
    if (!target) {
      return null;
    }
    if (!target.deletedAt) {
      return this.findOne(id, tenantId);
    }
    await this.unitRepository.restore(id);
    return this.findOne(id, tenantId);
  }

  /**
   * Hapus permanen unit yang **sudah** soft-deleted. Anak dengan parentId mengikuti aturan FK di DB.
   */
  async forceDelete(
    id: string,
    tenantId?: string | null,
    scopeUnitId?: string | null,
  ): Promise<void> {
    this.assertSessionUnit(id, scopeUnitId);
    const activeTenantId = this.normalizeTenantId(tenantId);
    const qb = this.unitRepository
      .createQueryBuilder('unit')
      .where('unit.id = :id', { id })
      .withDeleted();
    if (activeTenantId) {
      qb.andWhere('unit.tenantId = :tenantId', { tenantId: activeTenantId });
    }
    const target = await qb.getOne();
    if (!target) {
      throw new NotFoundException('Unit tidak ditemukan');
    }
    if (!target.deletedAt) {
      throw new BadRequestException(
        'Penghapusan permanen hanya untuk unit yang sudah di-soft-delete.',
      );
    }
    try {
      await this.unitRepository
        .createQueryBuilder()
        .delete()
        .from(Unit)
        .where('id = :id', { id })
        .execute();
    } catch (err) {
      assertNoForeignKeyViolation(err);
    }
  }

  async findAllPaginated(
    page: number = 1,
    limit: number = 10,
    search?: string,
    sortBy: string = 'createdAt',
    descending: boolean = true,
    tenantId?: string | null,
    isDeleted: boolean = false,
    scopeUnitId?: string | null,
  ): Promise<{
    data: Unit[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  }> {
    const skip = (page - 1) * limit;

    const activeTenantId = this.normalizeTenantId(tenantId);

    // Build query builder for flexible search
    const queryBuilder = this.unitRepository.createQueryBuilder('unit');
    if (isDeleted) {
      queryBuilder.withDeleted().where('unit.deletedAt IS NOT NULL');
    } else {
      queryBuilder.where('unit.deletedAt IS NULL');
    }
    if (activeTenantId) {
      queryBuilder.andWhere('unit.tenantId = :tenantId', {
        tenantId: activeTenantId,
      });
    }
    const scope = this.normalizeScopeUnitId(scopeUnitId);
    if (scope) {
      queryBuilder.andWhere('unit.id = :scopeUnitId', { scopeUnitId: scope });
    }

    // Add search condition if provided
    if (search) {
      queryBuilder.andWhere(
        '(unit.code ILIKE :search OR unit.name ILIKE :search OR unit.description ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    // Validate and set sortBy field (prevent SQL injection)
    const allowedSortFields = ['createdAt', 'updatedAt', 'code', 'name'];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const sortOrder = descending ? 'DESC' : 'ASC';

    // Get total count
    const total = await queryBuilder.getCount();

    // Get paginated data
    const data = await queryBuilder
      .orderBy(`unit.${sortField}`, sortOrder)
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
}
