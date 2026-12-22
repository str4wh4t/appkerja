import { describe, expect, it } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { UnitsService } from './units.service.js';

describe('UnitsService tenancy', () => {
  it('rejects a parent unit that is outside the active tenant', async () => {
    const service = Object.create(UnitsService.prototype) as UnitsService;
    (service as any).findOne = async () => null;
    await expect(
      service.create({ code: 'hq', name: 'HQ', parentId: 'other-unit' }, 'tenant-a'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a unit that parents itself', async () => {
    const service = Object.create(UnitsService.prototype) as UnitsService;
    (service as any).findOne = async (id: string) =>
      id === 'unit-1' ? { id: 'unit-1', tenantId: 'tenant-a' } : null;
    await expect(
      service.update('unit-1', { parentId: 'unit-1' }, 'tenant-a'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
