import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { CmsPage } from './entities/cms-page.entity.js';
import { CmsPageImage } from './entities/cms-page-image.entity.js';
import { BLOG_DERIVED_IMAGE_KINDS, BLOG_IMAGE_KINDS, type BlogImageKind } from '../blogs/blogs.constants.js';

const KIND_ORDER = new Map(BLOG_IMAGE_KINDS.map((kind, index) => [kind, index]));

@Injectable()
export class PageImagesService {
  constructor(@InjectRepository(CmsPageImage) private readonly imageRepository: Repository<CmsPageImage>) {}

  async findByPageIds(pageIds: string[]): Promise<CmsPageImage[]> {
    if (!pageIds.length) return [];
    const rows = await this.imageRepository.find({ where: { pageId: In(pageIds) } });
    return rows.sort((a, b) => a.pageId.localeCompare(b.pageId) || (KIND_ORDER.get(a.kind as BlogImageKind) ?? 99) - (KIND_ORDER.get(b.kind as BlogImageKind) ?? 99));
  }

  attach(rows: CmsPage[], images: CmsPageImage[]): CmsPage[] {
    const byPage = new Map<string, CmsPageImage[]>();
    for (const image of images) byPage.set(image.pageId, [...(byPage.get(image.pageId) || []), image]);
    for (const page of rows) {
      const list = byPage.get(page.id) || [];
      page.images = list;
      page.thumbnailUrl = this.urlOf(list, 'thumbnail');
      page.seoImageUrl = this.urlOf(list, 'seo');
      page.youtubeUrl = this.urlOf(list, 'youtube');
      page.squareUrl = this.urlOf(list, 'square');
      page.portraitUrl = this.urlOf(list, 'portrait');
      page.storyUrl = this.urlOf(list, 'story');
    }
    return rows;
  }

  async findDerivedUrls(pageId: string): Promise<string[]> {
    const rows = await this.imageRepository.find({ where: { pageId, kind: In([...BLOG_DERIVED_IMAGE_KINDS]) } });
    return rows.map((row) => row.url);
  }

  async upsert(pageId: string, kind: BlogImageKind, url: string, width: number, height: number, sizeBytes: number): Promise<void> {
    const existing = await this.imageRepository.findOne({ where: { pageId, kind } });
    if (existing) {
      existing.url = url; existing.width = width; existing.height = height; existing.sizeBytes = sizeBytes;
      await this.imageRepository.save(existing);
      return;
    }
    await this.imageRepository.save(this.imageRepository.create({ pageId, kind, url, width, height, sizeBytes }));
  }

  async deleteDerived(pageId: string): Promise<string[]> {
    const rows = await this.imageRepository.find({ where: { pageId, kind: In([...BLOG_DERIVED_IMAGE_KINDS]) } });
    if (rows.length) await this.imageRepository.delete({ pageId, kind: In([...BLOG_DERIVED_IMAGE_KINDS]) });
    return rows.map((row) => row.url);
  }

  private urlOf(images: CmsPageImage[], kind: BlogImageKind): string | null {
    return images.find((image) => image.kind === kind)?.url ?? null;
  }
}
