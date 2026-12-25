import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { Tenant } from './entities/tenant.entity.js';
import { User } from '../users/entities/user.entity.js';
import { BlogCategory } from '../blogs/blog-categories/entities/blog-category.entity.js';
import { assertNoForeignKeyViolation } from '../../common/assert-no-foreign-key-violation.js';

const TENANT_USER_RELATIONS = ['memberships', 'memberships.user'] as const;

@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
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

  async create(data: Partial<Tenant>): Promise<Tenant> {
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
    if (tenant.code === (process.env.DEFAULT_TENANT_CODE || 'default')) {
      throw new BadRequestException('The default tenant cannot be updated.');
    }
    await this.tenantRepository.update(id, data);
    return this.findOne(id, false);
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
