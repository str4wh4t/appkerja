import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { In, IsNull, Repository } from 'typeorm';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { BlogPage } from './entities/blog-page.entity.js';
import { BlogPageImage } from './entities/blog-page-image.entity.js';
import { BlogAccessService } from '../shared/blog-access.service.js';
import { BlogPageImagesService } from './blog-page-images.service.js';
import { UploadService } from '../../../storage/upload.service.js';
import { getImageJpegQualityFromConfig } from '../../../storage/image-encode.config.js';
import {
  BLOG_DERIVED_IMAGE_KINDS,
  BLOG_IMAGE_KIND_SIZE,
  BLOG_IMAGE_WIDTH,
  BLOG_IMAGE_HEIGHT,
  type BlogImageKind,
} from '../shared/blog-image.constants.js';
import { BLOG_PAGE_IMAGE_GENERATE_BATCH_MAX, BLOG_PAGE_IMAGE_GENERATE_QUEUE } from './blog-pages.constants.js';

export type BlogPageImageGenerateJobData = { blogPageId: string; tenantId: string; imageUrl: string };
const TARGETS = BLOG_DERIVED_IMAGE_KINDS.map((kind) => ({ kind, ...BLOG_IMAGE_KIND_SIZE[kind] }));
export const resetBlogPageImageGenerateState = {
  imageGenerateStatus: 'idle' as const,
  imageGenerateError: null,
  imageGeneratedAt: null,
  imageGenerateJobId: null,
};

@Injectable()
export class BlogPageImageGenerateService {
  private readonly logger = new Logger(BlogPageImageGenerateService.name);

  constructor(
    @InjectRepository(BlogPage) private readonly blogPageRepository: Repository<BlogPage>,
    @InjectQueue(BLOG_PAGE_IMAGE_GENERATE_QUEUE) private readonly generateQueue: Queue<BlogPageImageGenerateJobData>,
    private readonly blogAccess: BlogAccessService,
    private readonly blogPageImages: BlogPageImagesService,
    private readonly uploadService: UploadService,
    private readonly configService: ConfigService,
  ) {}

  async deleteDerivedFiles(urls: string[]): Promise<void> {
    for (const url of urls) {
      try { await this.uploadService.deleteStoredUploadByUrl(url); }
      catch (error) { this.logger.warn(`Could not clean up obsolete page image: ${url}`, error instanceof Error ? error.message : String(error)); }
    }
  }

  async cancelWaitingJob(jobId: string | null | undefined): Promise<void> {
    const id = String(jobId || '').trim();
    if (!id) return;
    const job = await this.generateQueue.getJob(id);
    if (job && ['waiting', 'delayed'].includes(await job.getState())) await job.remove();
  }

  async queueGenerate(ids: string[], tenantId: string | null | undefined): Promise<{ queuedCount: number; skippedCount: number }> {
    const activeTenantId = await this.blogAccess.assertActiveTenant(tenantId);
    const uniqueIds = [...new Set(ids.map((id) => String(id || '').trim()).filter(Boolean))];
    if (!uniqueIds.length) throw new BadRequestException('Select at least one page.');
    if (uniqueIds.length > BLOG_PAGE_IMAGE_GENERATE_BATCH_MAX) throw new BadRequestException(`Generate at most ${BLOG_PAGE_IMAGE_GENERATE_BATCH_MAX} blog pages at a time.`);
    const rows = await this.blogPageRepository.find({ where: { id: In(uniqueIds), tenantId: activeTenantId, deletedAt: IsNull() } });
    const byId = new Map(rows.map((row) => [row.id, row]));
    let queuedCount = 0;
    let skippedCount = 0;
    for (const id of uniqueIds) {
      const page = byId.get(id);
      const imageUrl = page?.imageUrl || undefined;
      if (!page || !imageUrl || ['queued', 'running'].includes(page.imageGenerateStatus)) { skippedCount += 1; continue; }
      const jobId = randomUUID();
      const claimed = await this.blogPageRepository.createQueryBuilder().update(BlogPage)
        .set({ imageGenerateStatus: 'queued', imageGenerateError: null, imageGenerateJobId: jobId })
        .where('id = :id AND "imageUrl" = :imageUrl AND "imageGenerateStatus" NOT IN (:...busy)', { id: page.id, imageUrl, busy: ['queued', 'running'] }).execute();
      if (!claimed.affected) { skippedCount += 1; continue; }
      try {
        await this.generateQueue.add(`Generate images: ${page.title || page.id}`.slice(0, 120), { blogPageId: page.id, tenantId: activeTenantId, imageUrl }, { attempts: 1, jobId, removeOnComplete: 100, removeOnFail: 100 });
      } catch (error) {
        await this.blogPageRepository.createQueryBuilder().update(BlogPage).set({ imageGenerateStatus: 'failed', imageGenerateError: 'Could not queue image generation.', imageGenerateJobId: null }).where('id = :id AND "imageGenerateJobId" = :jobId', { id: page.id, jobId }).execute();
        throw error;
      }
      queuedCount += 1;
    }
    return { queuedCount, skippedCount };
  }

  async processJob(jobId: string, data: BlogPageImageGenerateJobData): Promise<void> {
    const page = await this.blogPageRepository.findOne({ where: { id: data.blogPageId, tenantId: data.tenantId, deletedAt: IsNull() } });
    if (!page || page.imageUrl !== data.imageUrl || (page.imageGenerateJobId && page.imageGenerateJobId !== jobId)) return;
    const started = await this.blogPageRepository.createQueryBuilder().update(BlogPage)
      .set({ imageGenerateStatus: 'running', imageGenerateError: null })
      .where('id = :id AND "imageUrl" = :imageUrl AND "imageGenerateJobId" = :jobId', { id: page.id, imageUrl: data.imageUrl, jobId }).execute();
    if (!started.affected) return;
    const written: string[] = [];
    try {
      const source = await this.uploadService.readStoredUpload(data.imageUrl);
      const metadata = await sharp(source).metadata();
      if (metadata.format !== 'jpeg' || metadata.width !== BLOG_IMAGE_WIDTH || metadata.height !== BLOG_IMAGE_HEIGHT) {
        throw new BadRequestException(`Page image must be exactly ${BLOG_IMAGE_WIDTH}x${BLOG_IMAGE_HEIGHT} pixels.`);
      }
      const nextImages: Array<{ kind: BlogImageKind; url: string; width: number; height: number; sizeBytes: number }> = [];
      for (const target of TARGETS) {
        const buffer = await sharp(source).resize(target.width, target.height, { fit: 'cover', position: 'centre' }).jpeg({ quality: getImageJpegQualityFromConfig(this.configService) }).toBuffer();
        const stored = await this.uploadService.savePageDerivedImage(page.id, target.kind, buffer);
        written.push(stored.url);
        nextImages.push({ kind: target.kind, url: stored.url, width: target.width, height: target.height, sizeBytes: stored.sizeBytes });
      }
      let previous: string[] = [];
      const published = await this.blogPageRepository.manager.transaction(async (manager) => {
        const blogPages = manager.getRepository(BlogPage);
        const latest = await blogPages.findOne({ where: { id: page.id, tenantId: data.tenantId, deletedAt: IsNull() }, lock: { mode: 'pessimistic_write' } });
        if (!latest || latest.imageUrl !== data.imageUrl || latest.imageGenerateJobId !== jobId) return false;
        const images = new BlogPageImagesService(manager.getRepository(BlogPageImage));
        previous = await images.findDerivedUrls(latest.id);
        for (const image of nextImages) await images.upsert(page.id, image.kind, image.url, image.width, image.height, image.sizeBytes);
        await blogPages.update(page.id, { imageGenerateStatus: 'completed', imageGenerateError: null, imageGeneratedAt: new Date() });
        return true;
      });
      if (!published) { await this.deleteDerivedFiles(written); return; }
      await this.deleteDerivedFiles(previous.filter((url) => !written.includes(url)));
    } catch (error) {
      await this.deleteDerivedFiles(written);
      const message = error instanceof Error && error.message ? error.message.slice(0, 500) : 'Page images could not be generated.';
      await this.blogPageRepository.createQueryBuilder().update(BlogPage).set({ imageGenerateStatus: 'failed', imageGenerateError: message })
        .where('id = :id AND "tenantId" = :tenantId AND "imageUrl" = :imageUrl AND "imageGenerateJobId" = :jobId', { id: data.blogPageId, tenantId: data.tenantId, imageUrl: data.imageUrl, jobId }).execute();
      throw error;
    }
  }
}
