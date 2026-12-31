import { describe, expect, it, mock } from 'bun:test';
import sharp from 'sharp';
import { BlogPostImageGenerateService } from './blog-post-image-generate.service.js';

describe('image generation when master changes', () => {
  it('discards generated files when the locked master no longer matches', async () => {
    const source = await sharp({ create: { width: 3840, height: 2160, channels: 3, background: '#cccccc' } }).jpeg().toBuffer();
    const update = mock(async () => ({ affected: 1 }));
    const lockedFind = mock(async () => ({ imageUrl: 'new-master', imageGenerateJobId: null }));
    const transaction = mock(async (callback: (manager: any) => Promise<unknown>) => callback({ getRepository: () => ({ findOne: lockedFind }) }));
    const repository = {
      findOne: mock(async () => ({ id: 'blog', imageUrl: 'old-master', imageGenerateJobId: 'job' })),
      createQueryBuilder: () => ({ update: () => ({ set: () => ({ where: () => ({ execute: update }) }) }) }),
      manager: { transaction },
    };
    let count = 0;
    const deleted: string[] = [];
    const storage = {
      readStoredUpload: mock(async () => source),
      saveBlogDerivedImage: mock(async () => ({ url: `derived-${++count}`, sizeBytes: 100 })),
      deleteStoredUploadByUrl: mock(async (url: string) => { deleted.push(url); }),
    };
    const service = new BlogPostImageGenerateService(repository as any, {} as any, {} as any, {} as any, storage as any, { get: () => undefined } as any);
    await service.processJob('job', { blogPostId: 'blog', tenantId: 'tenant', imageUrl: 'old-master' });
    expect(lockedFind).toHaveBeenCalled();
    expect(count).toBe(7);
    expect(deleted).toHaveLength(7);
  });
});
