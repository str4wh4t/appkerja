import 'reflect-metadata';
import { describe, expect, it } from 'bun:test';
import { PERMISSIONS_KEY } from '../auth/decorators/permissions.decorator.js';
import { MediaResolver } from './media.resolver.js';

describe('media resolver permissions', () => {
  it('requires the appropriate permission for every operation', () => {
    const actions: Record<string, string> = { list: 'media.read', context: 'media.read', url: 'media.read', folder: 'media.create', upload: 'media.upload', remove: 'media.delete' };
    for (const [method, permission] of Object.entries(actions)) {
      expect(Reflect.getMetadata(PERMISSIONS_KEY, (MediaResolver.prototype as any)[method])).toEqual([permission]);
    }
  });
});
