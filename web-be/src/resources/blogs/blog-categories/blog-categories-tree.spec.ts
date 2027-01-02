import { describe, expect, it, mock } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { BlogCategoriesService } from './blog-categories.service.js';

describe('BlogPost category hierarchy', () => {
  const setup = (category: any) => {
    const update = mock(async () => ({}));
    const remove = mock(async () => ({}));
    const query = mock(
      async (_sql: string, _params?: unknown[]) => [] as Array<{ id: string }>,
    );
    const repo = {
      findOne: mock(async ({ where }: any) => where.isDefault ? { id: 'articles', isDefault: true } : category),
      update,
      delete: remove,
    };
    const manager = { query, getRepository: () => repo };
    const repository = { manager: { transaction: async (fn: any) => fn(manager) } };
    const access = { assertActiveTenant: async () => 'tenant' };
    return { service: new BlogCategoriesService(repository as any, access as any), repo, query };
  };

  it('reassigns blog_posts to Articles and children to the deleted category parent', async () => {
    const { service, repo, query } = setup({ id: 'old', parentId: 'parent', isDefault: false });
    await service.remove('old', 'tenant');
    expect(query).toHaveBeenCalledWith(expect.stringContaining('UPDATE blog_posts'), ['articles', 'tenant', 'old']);
    expect(repo.update).toHaveBeenCalledWith({ tenantId: 'tenant', parentId: 'old' }, { parentId: 'parent' });
    expect(repo.delete).toHaveBeenCalledWith({ id: 'old', tenantId: 'tenant' });
  });

  it('moves children of root categories to Articles', async () => {
    const { service, repo } = setup({ id: 'old', parentId: null, isDefault: false });
    await service.remove('old', 'tenant');
    expect(repo.update).toHaveBeenCalledWith({ tenantId: 'tenant', parentId: 'old' }, { parentId: 'articles' });
  });

  it('rejects deleting or editing Articles', async () => {
    const { service, repo } = setup({ id: 'articles', isDefault: true });
    await expect(service.remove('articles', 'tenant')).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.update('articles', { name: 'Changed' }, 'tenant')).rejects.toBeInstanceOf(BadRequestException);
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it('rejects selecting a descendant as parent', async () => {
    const { service, query } = setup({ id: 'old', isDefault: false });
    query.mockImplementation(async (sql: string) => sql.includes('WITH RECURSIVE') ? [{ id: 'child' }, { id: 'old' }] : []);
    await expect(service.update('old', { parentId: 'child' }, 'tenant')).rejects.toThrow('own parent or descendant');
  });
});
