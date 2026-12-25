import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Tenant } from '../tenants/entities/tenant.entity.js';

@Injectable()
export class BlogPostsAccessService {
  constructor(
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
  ) {}

  async isActiveTenant(tenantId?: string | null): Promise<boolean> {
    const id = String(tenantId || '').trim();
    if (!id) return false;
    const tenant = await this.tenantRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });
    return Boolean(tenant);
  }

  async assertActiveTenant(tenantId?: string | null): Promise<string> {
    const id = String(tenantId || '').trim();
    if (!id) {
      throw new ForbiddenException(
        'Tenant context is required. Please select active tenant first.',
      );
    }
    if (!(await this.isActiveTenant(id))) {
      throw new ForbiddenException(
        'The active tenant was not found or is unavailable.',
      );
    }
    return id;
  }

  async findActiveTenantIdByCode(code: string): Promise<string | null> {
    const normalizedCode = String(code || '').trim();
    if (!normalizedCode) return null;
    const tenant = await this.tenantRepository.findOne({
      where: { code: normalizedCode, deletedAt: IsNull() },
      select: { id: true },
    });
    return tenant?.id ?? null;
  }
}
