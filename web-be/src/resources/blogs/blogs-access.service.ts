import { ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Tenant } from '../tenants/entities/tenant.entity.js';

@Injectable()
export class BlogsAccessService {
  constructor(
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
    private readonly configService: ConfigService,
  ) {}

  defaultTenantCode(): string {
    return (
      this.configService.get<string>('app.defaultTenantCode') || 'default'
    );
  }

  async isDefaultTenant(tenantId?: string | null): Promise<boolean> {
    const id = String(tenantId || '').trim();
    if (!id) return false;
    const tenant = await this.tenantRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });
    return Boolean(tenant && tenant.code === this.defaultTenantCode());
  }

  async assertDefaultTenant(tenantId?: string | null): Promise<string> {
    const id = String(tenantId || '').trim();
    if (!id) {
      throw new ForbiddenException(
        'Tenant context is required. Please select active tenant first.',
      );
    }
    const allowed = await this.isDefaultTenant(id);
    if (!allowed) {
      throw new ForbiddenException(
        'CMS is only available on the default tenant.',
      );
    }
    return id;
  }
}
