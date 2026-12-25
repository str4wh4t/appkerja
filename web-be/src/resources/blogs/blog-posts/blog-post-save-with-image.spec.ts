import { describe, expect, it, mock, spyOn } from 'bun:test';
import { BlogPostsService } from './blog-posts.service.js';
import { BlogPost } from './entities/blog-post.entity.js';
import { BlogPostImage } from './entities/blog-post-image.entity.js';

function setup() {
  const blogRepo = { findOne: mock(async () => ({ imageUrl: 'old-master', imageGenerateJobId: 'old-job' })), update: mock(async () => ({})) };
  const imageRepo = { find: mock(async () => [{ url: 'old-derived' }]), delete: mock(async () => ({})) };
  const manager = { getRepository: (entity: unknown) => entity === BlogPost ? blogRepo : entity === BlogPostImage ? imageRepo : {} };
  const transaction = mock(async (callback: (manager: any) => Promise<void>) => callback(manager));
  const upload = { saveBlogPostImageFromUpload: mock(async () => ({ url: 'new-master' })) };
  const generation = { deleteDerivedFiles: mock(async (_urls: string[]) => {}), cancelWaitingJob: mock(async (_id: string) => {}) };
  const service = new BlogPostsService({ manager: { transaction } } as any, {} as any, {} as any, {} as any, {} as any,
    { assertActiveTenant: async () => 'tenant' } as any, {} as any, {} as any, upload as any, {} as any, generation as any);
  service.findOne = mock(async () => ({ id: 'blog' } as any));
  return { service, transaction, upload, generation, blogRepo, imageRepo };
}

describe('save blog with image', () => {
  it('does not start a database transaction when upload fails', async () => {
    const x = setup();
    x.upload.saveBlogPostImageFromUpload.mockImplementation(async () => { throw new Error('upload failed'); });
    await expect(x.service.saveWithImage('blog', {}, { activeTenantId: 'tenant' } as any, {} as any)).rejects.toThrow('upload failed');
    expect(x.transaction).not.toHaveBeenCalled();
  });

  it('cleans the new file and preserves old files if transaction fails', async () => {
    const x = setup();
    x.transaction.mockImplementation(async () => { throw new Error('database failed'); });
    await expect(x.service.saveWithImage('blog', {}, { activeTenantId: 'tenant' } as any, {} as any)).rejects.toThrow('database failed');
    expect(x.generation.deleteDerivedFiles).toHaveBeenCalledWith(['new-master']);
    expect(x.generation.cancelWaitingJob).not.toHaveBeenCalled();
  });

  it('changes master and removes derived rows together before cleaning old files', async () => {
    const x = setup();
    const update = spyOn(BlogPostsService.prototype, 'update').mockResolvedValue({ id: 'blog' } as any);
    try {
      await x.service.saveWithImage('blog', {}, { activeTenantId: 'tenant' } as any, {} as any);
      expect(x.blogRepo.update).toHaveBeenCalledWith('blog', expect.objectContaining({ imageUrl: 'new-master', imageGenerateStatus: 'idle' }));
      expect(x.imageRepo.delete).toHaveBeenCalled();
      expect(x.generation.deleteDerivedFiles).toHaveBeenCalledWith(['old-master', 'old-derived']);
      expect(x.generation.cancelWaitingJob).toHaveBeenCalledWith('old-job');
    } finally { update.mockRestore(); }
  });

  it('removes the master only inside the save transaction', async () => {
    const x = setup();
    const update = spyOn(BlogPostsService.prototype, 'update').mockResolvedValue({ id: 'blog' } as any);
    try {
      await x.service.saveWithImage('blog', {}, { activeTenantId: 'tenant' } as any, null, true);
      expect(x.blogRepo.update).toHaveBeenCalledWith('blog', expect.objectContaining({ imageUrl: null }));
      expect(x.generation.deleteDerivedFiles).toHaveBeenCalledWith(['old-master', 'old-derived']);
    } finally { update.mockRestore(); }
  });
});
