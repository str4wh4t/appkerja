import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Blog } from './entities/blog.entity.js';
import { BlogImage } from './entities/blog-image.entity.js';
import {
  BLOG_DERIVED_IMAGE_KINDS,
  BLOG_IMAGE_KINDS,
  type BlogImageKind,
} from './blogs.constants.js';

const KIND_ORDER = new Map(BLOG_IMAGE_KINDS.map((kind, index) => [kind, index]));

@Injectable()
export class BlogImagesService {
  constructor(
    @InjectRepository(BlogImage)
    private readonly imageRepository: Repository<BlogImage>,
  ) {}

  async findByBlogIds(blogIds: string[]): Promise<BlogImage[]> {
    if (blogIds.length === 0) return [];
    const rows = await this.imageRepository.find({
      where: { blogId: In(blogIds) },
    });
    return rows.sort((left, right) => {
      const blogOrder = left.blogId.localeCompare(right.blogId);
      if (blogOrder !== 0) return blogOrder;
      return this.kindOrder(left.kind) - this.kindOrder(right.kind);
    });
  }

  attach(rows: Blog[], images: BlogImage[]): Blog[] {
    const byBlog = new Map<string, BlogImage[]>();
    for (const image of images) {
      const list = byBlog.get(image.blogId) ?? [];
      list.push(image);
      byBlog.set(image.blogId, list);
    }
    for (const row of rows) {
      const list = byBlog.get(row.id) ?? [];
      row.images = list;
      row.thumbnailUrl = this.urlOf(list, 'thumbnail');
      row.seoImageUrl = this.urlOf(list, 'seo');
      row.youtubeUrl = this.urlOf(list, 'youtube');
      row.squareUrl = this.urlOf(list, 'square');
      row.portraitUrl = this.urlOf(list, 'portrait');
      row.storyUrl = this.urlOf(list, 'story');
    }
    return rows;
  }

  async findDerivedUrls(blogId: string): Promise<string[]> {
    const rows = await this.imageRepository.find({
      where: { blogId, kind: In([...BLOG_DERIVED_IMAGE_KINDS]) },
    });
    return rows.map((row) => row.url);
  }

  async upsert(
    blogId: string,
    kind: BlogImageKind,
    url: string,
    width: number | null,
    height: number | null,
    sizeBytes: number | null,
  ): Promise<void> {
    const existing = await this.imageRepository.findOne({
      where: { blogId, kind },
    });
    if (existing) {
      existing.url = url;
      existing.width = width;
      existing.height = height;
      existing.sizeBytes = sizeBytes;
      await this.imageRepository.save(existing);
      return;
    }
    await this.imageRepository.save(
      this.imageRepository.create({
        blogId,
        kind,
        url,
        width,
        height,
        sizeBytes,
      }),
    );
  }

  async deleteKinds(blogId: string, kinds: BlogImageKind[]): Promise<string[]> {
    if (kinds.length === 0) return [];
    const rows = await this.imageRepository.find({
      where: { blogId, kind: In(kinds) },
    });
    if (rows.length === 0) return [];
    await this.imageRepository.delete({ blogId, kind: In(kinds) });
    return rows.map((row) => row.url);
  }

  private urlOf(images: BlogImage[], kind: BlogImageKind): string | null {
    return images.find((image) => image.kind === kind)?.url ?? null;
  }

  private kindOrder(kind: string): number {
    return KIND_ORDER.get(kind as BlogImageKind) ?? BLOG_IMAGE_KINDS.length;
  }
}
