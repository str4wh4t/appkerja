import { describe, expect, it, mock } from 'bun:test';
import { MediaService } from './media.service.js';
import { Readable } from 'node:stream';

const object = (key: string) => ({ key, size: 12, lastModified: null });
function fixture() {
  const refs = [
    { ref: 'private:blogs/a.jpg', tenantId: 'tenant-a', kind: 'blog' },
    { ref: 'private:blogs/b.jpg', tenantId: 'tenant-b', kind: 'blog' },
    { ref: 'private:messages/private.pdf', tenantId: 'tenant-a', kind: 'message', senderId: 'alice', recipientId: 'bob', fileName: 'original.pdf' },
  ];
  const storage = {
    mediaBuckets: () => ['private'], mediaPrivateBucket: () => 'private',
    listMediaObjects: mock(async () => ['blogs/a.jpg', 'blogs/b.jpg', 'messages/private.pdf', 'unknown.dat', 'media/tenant-a/file.png', 'media/tenant-a/alice/new.png', 'media/tenant-a/bob/shared.png', 'media/tenant-b/file.png'].map(object)),
    parseMediaRef: (ref: string) => { const [bucket, key] = ref.split(':'); return { bucket, key }; },
    mediaRef: (bucket: string, key: string) => `${bucket}:${key}`,
    resolveAccessUrl: mock(async () => 'signed-url'),
    mediaExists: mock(async () => true),
    createMediaObject: mock(async (_bucket: string, _key: string, _body: Buffer, _mime: string) => {}),
    deleteByStoredValue: mock(async () => {}),
  };
  const db = { query: mock(async () => refs) };
  return { service: new MediaService(storage as any, db as any, { get: () => undefined } as any), storage };
}
const user = { id: 'alice', activeTenantId: 'tenant-a', activeRoleCode: 'admin' } as any;

describe('media tenant isolation', () => {
  it('shows tenant-owned files and participant attachments without exposing other tenants or unknown files', async () => {
    const { service } = fixture();
    const keys = (await service.list(user)).map((item) => item.key);
    expect(keys).toEqual(['blogs/a.jpg', 'media/tenant-a/alice/new.png', 'media/tenant-a/bob/shared.png', 'media/tenant-a/file.png', 'messages/private.pdf']);
    expect((await service.list(user)).find((item) => item.key === 'messages/private.pdf')?.fileName).toBe('original.pdf');
    expect((await service.list({ ...user, id: 'charlie' })).map((item) => item.key)).not.toContain('messages/private.pdf');
  });

  it('allows superadmin to see unknown files but protects referenced and unknown objects', async () => {
    const { service, storage } = fixture();
    const admin = { ...user, activeRoleCode: 'superadmin' };
    expect((await service.list(admin)).map((item) => item.key)).toContain('unknown.dat');
    await expect(service.remove(admin, 'blogs/a.jpg')).rejects.toThrow();
    await expect(service.remove(admin, 'unknown.dat')).rejects.toThrow();
    expect(storage.deleteByStoredValue).not.toHaveBeenCalled();
  });

  it('denies cross-tenant file access and paths even when a key is supplied directly', async () => {
    const { service } = fixture();
    await expect(service.url(user, 'private', 'blogs/b.jpg')).rejects.toThrow();
    await expect(service.url(user, 'private', 'media/tenant-a/../file.png')).rejects.toThrow();
    await expect(service.remove(user, 'media/tenant-b/file.png')).rejects.toThrow();
    await expect(service.remove(user, 'media/tenant-a/../file.png')).rejects.toThrow();
  });

  it('permits deletion only for managed objects and rejects non-empty folders', async () => {
    const { service, storage } = fixture();
    await service.remove(user, 'media/tenant-a/file.png');
    expect(storage.deleteByStoredValue).toHaveBeenCalledWith('private:media/tenant-a/file.png');
    storage.listMediaObjects.mockResolvedValueOnce([object('media/tenant-a/folder/'), object('media/tenant-a/folder/file.png')]);
    storage.listMediaObjects.mockResolvedValueOnce([object('media/tenant-a/folder/'), object('media/tenant-a/folder/file.png')]);
    await expect(service.remove(user, 'media/tenant-a/folder/')).rejects.toThrow('Folder must be empty.');
  });

  it('organizes new uploads and folders under the active tenant and user', async () => {
    const { service, storage } = fixture();
    expect(service.context(user).root).toBe('media/tenant-a/alice/');
    await expect(service.folder(user, 'media/tenant-a/bob/', 'new-folder')).rejects.toThrow('Select a folder in My media.');
    await expect(service.upload(user, 'media/tenant-a/', {} as any)).rejects.toThrow('Select a folder in My media.');
    await service.folder(user, 'media/tenant-a/alice/', 'new-folder');
    expect(storage.createMediaObject).toHaveBeenCalledWith('private', 'media/tenant-a/alice/new-folder/', expect.any(Buffer), 'application/octet-stream');
    storage.mediaExists.mockResolvedValueOnce(false);
    await service.upload(user, 'media/tenant-a/alice/new-folder/', { filename: 'file.txt', createReadStream: () => Readable.from([Buffer.from('test')]) } as any);
    expect(storage.createMediaObject).toHaveBeenCalledWith('private', 'media/tenant-a/alice/new-folder/file.txt', expect.any(Buffer), 'application/octet-stream');
  });
});
