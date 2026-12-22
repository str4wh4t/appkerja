import { describe, expect, it } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { User } from '../users/entities/user.entity.js';

describe('impersonate while already impersonating', () => {
  it('rejects a session that already has impersonatedByUserId', async () => {
    const service = Object.create(AuthService.prototype) as AuthService;
    const currentUser = {
      id: 'impersonated-user',
      impersonatedByUserId: 'original-user',
    } as User & { impersonatedByUserId?: string };

    await expect(service.impersonate(currentUser, 'another-user')).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.impersonate(currentUser, 'another-user')).rejects.toThrow(
      'Tidak dapat melakukan impersonate saat sedang dalam mode impersonate',
    );
  });
});
