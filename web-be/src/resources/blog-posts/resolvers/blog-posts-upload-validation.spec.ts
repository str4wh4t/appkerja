import { describe, expect, it, mock } from 'bun:test';
import { ValidationPipe } from '@nestjs/common';
import { BlogPostsMutation } from './blog-posts.mutation.js';

describe('blog save upload argument', () => {
  const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
  const metadata = { type: 'body' as const, metatype: Object, data: 'file' };

  it('accepts a null upload when saving image removal', async () => {
    const file = await pipe.transform(null, metadata);
    const saveWithImage = mock(async () => ({ id: 'blog' }));
    const resolver = new BlogPostsMutation({ saveWithImage } as any);
    await resolver.updateWithImage({} as any, 'blog', {}, true, file);
    expect(saveWithImage).toHaveBeenCalledWith('blog', {}, expect.anything(), null, true);
  });

  it('accepts an upload promise and forwards the resolved file', async () => {
    const upload = { filename: 'blog.jpg' };
    const file = await pipe.transform(Promise.resolve(upload), metadata);
    const saveWithImage = mock(async () => ({ id: 'blog' }));
    const resolver = new BlogPostsMutation({ saveWithImage } as any);
    await resolver.createWithImage({} as any, {} as any, file);
    expect(saveWithImage).toHaveBeenCalledWith(null, {}, expect.anything(), upload);
  });
});
