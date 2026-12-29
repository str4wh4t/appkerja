import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { BlogPost } from './entities/blog-post.entity.js';
import { BlogPostImage } from './entities/blog-post-image.entity.js';
import {
  BLOG_DERIVED_IMAGE_KINDS,
  BLOG_IMAGE_KINDS,
  type BlogImageKind,
} from '../shared/blog-image.constants.js';

const KIND_ORDER = new Map(BLOG_IMAGE_KINDS.map((kind, index) => [kind, index]));

@Injectable()
export class BlogPostImagesService {
  constructor(
    @InjectRepository(BlogPostImage)
    private readonly imageRepository: Repository<BlogPostImage>,
  ) {}

  async findByBlogPostIds(blogPostIds: string[]): Promise<BlogPostImage[]> {
    if (blogPostIds.length === 0) return [];
    const rows = await this.imageRepository.find({
      where: { blogPostId: In(blogPostIds) },
    });
    return rows.sort((left, right) => {
      const blogOrder = left.blogPostId.localeCompare(right.blogPostId);
      if (blogOrder !== 0) return blogOrder;
      return this.kindOrder(left.kind) - this.kindOrder(right.kind);
    });
  }

  attach(rows: BlogPost[], images: BlogPostImage[]): BlogPost[] {
    const byBlog = new Map<string, BlogPostImage[]>();
    for (const image of images) {
      const list = byBlog.get(image.blogPostId) ?? [];
      list.push(image);
      byBlog.set(image.blogPostId, list);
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
      row.landscape43Url = this.urlOf(list, 'landscape43');
    }
    return rows;
  }

  async findDerivedUrls(blogPostId: string): Promise<string[]> {
    const rows = await this.imageRepository.find({
      where: { blogPostId, kind: In([...BLOG_DERIVED_IMAGE_KINDS]) },
    });
    return rows.map((row) => row.url);
  }

  async upsert(
    blogPostId: string,
    kind: BlogImageKind,
    url: string,
    width: number | null,
    height: number | null,
    sizeBytes: number | null,
  ): Promise<void> {
    const existing = await this.imageRepository.findOne({
      where: { blogPostId, kind },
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
        blogPostId,
        kind,
        url,
        width,
        height,
        sizeBytes,
      }),
    );
  }

  async deleteKinds(blogPostId: string, kinds: BlogImageKind[]): Promise<string[]> {
    if (kinds.length === 0) return [];
    const rows = await this.imageRepository.find({
      where: { blogPostId, kind: In(kinds) },
    });
    if (rows.length === 0) return [];
    await this.imageRepository.delete({ blogPostId, kind: In(kinds) });
    return rows.map((row) => row.url);
  }

  private urlOf(images: BlogPostImage[], kind: BlogImageKind): string | null {
    return images.find((image) => image.kind === kind)?.url ?? null;
  }

  private kindOrder(kind: string): number {
    return KIND_ORDER.get(kind as BlogImageKind) ?? BLOG_IMAGE_KINDS.length;
  }
}
