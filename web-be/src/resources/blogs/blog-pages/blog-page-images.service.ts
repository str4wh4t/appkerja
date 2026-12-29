import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { BlogPage } from './entities/blog-page.entity.js';
import { BlogPageImage } from './entities/blog-page-image.entity.js';
import { BLOG_DERIVED_IMAGE_KINDS, BLOG_IMAGE_KINDS, type BlogImageKind } from '../shared/blog-image.constants.js';

const KIND_ORDER = new Map(BLOG_IMAGE_KINDS.map((kind, index) => [kind, index]));

@Injectable()
export class BlogPageImagesService {
  constructor(@InjectRepository(BlogPageImage) private readonly imageRepository: Repository<BlogPageImage>) {}

  async findByBlogPageIds(blogPageIds: string[]): Promise<BlogPageImage[]> {
    if (!blogPageIds.length) return [];
    const rows = await this.imageRepository.find({ where: { blogPageId: In(blogPageIds) } });
    return rows.sort((a, b) => a.blogPageId.localeCompare(b.blogPageId) || (KIND_ORDER.get(a.kind as BlogImageKind) ?? 99) - (KIND_ORDER.get(b.kind as BlogImageKind) ?? 99));
  }

  attach(rows: BlogPage[], images: BlogPageImage[]): BlogPage[] {
    const byPage = new Map<string, BlogPageImage[]>();
    for (const image of images) byPage.set(image.blogPageId, [...(byPage.get(image.blogPageId) || []), image]);
    for (const page of rows) {
      const list = byPage.get(page.id) || [];
      page.images = list;
      page.thumbnailUrl = this.urlOf(list, 'thumbnail');
      page.seoImageUrl = this.urlOf(list, 'seo');
      page.youtubeUrl = this.urlOf(list, 'youtube');
      page.squareUrl = this.urlOf(list, 'square');
      page.portraitUrl = this.urlOf(list, 'portrait');
      page.storyUrl = this.urlOf(list, 'story');
      page.landscape43Url = this.urlOf(list, 'landscape43');
    }
    return rows;
  }

  async findDerivedUrls(blogPageId: string): Promise<string[]> {
    const rows = await this.imageRepository.find({ where: { blogPageId, kind: In([...BLOG_DERIVED_IMAGE_KINDS]) } });
    return rows.map((row) => row.url);
  }

  async upsert(blogPageId: string, kind: BlogImageKind, url: string, width: number, height: number, sizeBytes: number): Promise<void> {
    const existing = await this.imageRepository.findOne({ where: { blogPageId, kind } });
    if (existing) {
      existing.url = url; existing.width = width; existing.height = height; existing.sizeBytes = sizeBytes;
      await this.imageRepository.save(existing);
      return;
    }
    await this.imageRepository.save(this.imageRepository.create({ blogPageId, kind, url, width, height, sizeBytes }));
  }

  async deleteDerived(blogPageId: string): Promise<string[]> {
    const rows = await this.imageRepository.find({ where: { blogPageId, kind: In([...BLOG_DERIVED_IMAGE_KINDS]) } });
    if (rows.length) await this.imageRepository.delete({ blogPageId, kind: In([...BLOG_DERIVED_IMAGE_KINDS]) });
    return rows.map((row) => row.url);
  }

  private urlOf(images: BlogPageImage[], kind: BlogImageKind): string | null {
    return images.find((image) => image.kind === kind)?.url ?? null;
  }
}
