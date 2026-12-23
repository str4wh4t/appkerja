import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { In, IsNull, Repository } from 'typeorm';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { Blog } from './entities/blog.entity.js';
import { BlogImage } from './entities/blog-image.entity.js';
import { BlogsAccessService } from './blogs-access.service.js';
import { BlogImagesService } from './blog-images.service.js';
import { UploadService } from '../../storage/upload.service.js';
import {
  BLOG_DERIVED_IMAGE_KINDS,
  BLOG_IMAGE_GENERATE_BATCH_MAX,
  BLOG_IMAGE_GENERATE_QUEUE,
  BLOG_IMAGE_HEIGHT,
  BLOG_IMAGE_KIND_SIZE,
  BLOG_IMAGE_WIDTH,
  type BlogImageKind,
} from './blogs.constants.js';

export type BlogImageGenerateJobData = {
  blogId: string;
  tenantId: string;
  imageUrl: string;
};

const DERIVED_TARGETS: Array<{
  kind: BlogImageKind;
  width: number;
  height: number;
}> = BLOG_DERIVED_IMAGE_KINDS.map((kind) => ({
  kind,
  width: BLOG_IMAGE_KIND_SIZE[kind].width,
  height: BLOG_IMAGE_KIND_SIZE[kind].height,
}));

export const resetImageGenerateState = {
  imageGenerateStatus: 'idle' as const,
  imageGenerateError: null,
  imageGeneratedAt: null,
  imageGenerateJobId: null,
};

export function blogImageGenerateJobName(title: string, id: string): string {
  const label = String(title || '').trim() || id;
  return `Generate images: ${label}`.slice(0, 120);
}

@Injectable()
export class BlogImageGenerateService {
  private readonly logger = new Logger(BlogImageGenerateService.name);
  constructor(
    @InjectRepository(Blog)
    private readonly blogRepository: Repository<Blog>,
    @InjectQueue(BLOG_IMAGE_GENERATE_QUEUE)
    private readonly generateQueue: Queue<BlogImageGenerateJobData>,
    private readonly blogsAccess: BlogsAccessService,
    private readonly blogImages: BlogImagesService,
    private readonly uploadService: UploadService,
  ) {}

  derivedUrls(blog: Blog): string[] {
    return [
      blog.thumbnailUrl,
      blog.seoImageUrl,
      blog.youtubeUrl,
      blog.squareUrl,
      blog.portraitUrl,
      blog.storyUrl,
    ].filter((url): url is string => Boolean(url));
  }

  async deleteDerivedFiles(urls: string[]): Promise<void> {
    for (const url of urls) {
      try {
        await this.uploadService.deleteStoredUploadByUrl(url);
      } catch (error) {
        this.logger.warn(`Could not clean up obsolete blog image: ${url}`, error instanceof Error ? error.message : String(error));
      }
    }
  }

  async cancelWaitingJob(jobId: string | null | undefined): Promise<void> {
    const id = String(jobId || '').trim();
    if (!id) return;
    const job = await this.generateQueue.getJob(id);
    if (!job) return;
    const state = await job.getState();
    if (state === 'waiting' || state === 'delayed') {
      await job.remove();
    }
  }

  async queueGenerate(
    ids: string[],
    tenantId: string | null | undefined,
  ): Promise<{ queuedCount: number; skippedCount: number }> {
    const activeTenantId = await this.blogsAccess.assertDefaultTenant(tenantId);
    const uniqueIds = [
      ...new Set(ids.map((id) => String(id || '').trim()).filter(Boolean)),
    ];
    if (uniqueIds.length === 0) {
      throw new BadRequestException('Select at least one blog.');
    }
    if (uniqueIds.length > BLOG_IMAGE_GENERATE_BATCH_MAX) {
      throw new BadRequestException(
        `Generate at most ${BLOG_IMAGE_GENERATE_BATCH_MAX} blogs at a time.`,
      );
    }

    const rows = await this.blogRepository.find({
      where: {
        id: In(uniqueIds),
        tenantId: activeTenantId,
        deletedAt: IsNull(),
      },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    let queuedCount = 0;
    let skippedCount = 0;

    for (const id of uniqueIds) {
      const blog = byId.get(id);
      const imageUrl = blog?.imageUrl || undefined;
      if (
        !blog ||
        !imageUrl ||
        blog.imageGenerateStatus === 'queued' ||
        blog.imageGenerateStatus === 'running'
      ) {
        skippedCount += 1;
        continue;
      }

      const jobId = randomUUID();
      const claimed = await this.blogRepository.createQueryBuilder().update(Blog)
        .set({ imageGenerateStatus: 'queued', imageGenerateError: null, imageGenerateJobId: jobId })
        .where('id = :id AND "imageUrl" = :imageUrl AND "imageGenerateStatus" NOT IN (:...busy)', { id: blog.id, imageUrl, busy: ['queued', 'running'] })
        .execute();
      if (!claimed.affected) { skippedCount += 1; continue; }
      try {
        await this.generateQueue.add(
        blogImageGenerateJobName(blog.title, blog.id),
        {
          blogId: blog.id,
          tenantId: activeTenantId,
          imageUrl,
        },
        {
          attempts: 1,
          jobId,
          removeOnComplete: 100,
          removeOnFail: 100,
        },
        );
      } catch (error) {
        await this.blogRepository.createQueryBuilder().update(Blog)
          .set({ imageGenerateStatus: 'failed', imageGenerateError: 'Could not queue image generation.', imageGenerateJobId: null })
          .where('id = :id AND "imageGenerateJobId" = :jobId', { id: blog.id, jobId }).execute();
        throw error;
      }
      queuedCount += 1;
    }

    return { queuedCount, skippedCount };
  }

  async processJob(
    jobId: string,
    data: BlogImageGenerateJobData,
  ): Promise<void> {
    const blog = await this.blogRepository.findOne({
      where: {
        id: data.blogId,
        tenantId: data.tenantId,
        deletedAt: IsNull(),
      },
    });
    if (!blog || blog.imageUrl !== data.imageUrl) return;
    if (blog.imageGenerateJobId && blog.imageGenerateJobId !== jobId) return;

    const started = await this.blogRepository.createQueryBuilder().update(Blog)
      .set({ imageGenerateStatus: 'running', imageGenerateError: null })
      .where('id = :id AND "imageUrl" = :imageUrl AND "imageGenerateJobId" = :jobId', { id: blog.id, imageUrl: data.imageUrl, jobId })
      .execute();
    if (!started.affected) return;

    const written: string[] = [];
    try {
      const source = await this.uploadService.readStoredUpload(data.imageUrl);
      const metadata = await sharp(source).metadata();
      if (
        metadata.format !== 'jpeg' ||
        metadata.width !== BLOG_IMAGE_WIDTH ||
        metadata.height !== BLOG_IMAGE_HEIGHT
      ) {
        throw new BadRequestException(
          `Blog image must be exactly ${BLOG_IMAGE_WIDTH}x${BLOG_IMAGE_HEIGHT} pixels.`,
        );
      }

      const nextImages: Array<{
        kind: BlogImageKind;
        url: string;
        width: number;
        height: number;
        sizeBytes: number;
      }> = [];
      for (const target of DERIVED_TARGETS) {
        const buffer = await sharp(source)
          .resize(target.width, target.height, {
            fit: 'cover',
            position: 'centre',
          })
          .jpeg({ quality: 85 })
          .toBuffer();
        const stored = await this.uploadService.saveBlogDerivedImage(
          blog.id,
          target.kind,
          buffer,
        );
        written.push(stored.url);
        nextImages.push({
          kind: target.kind,
          url: stored.url,
          width: target.width,
          height: target.height,
          sizeBytes: stored.sizeBytes,
        });
      }

      let previous: string[] = [];
      const published = await this.blogRepository.manager.transaction(async (manager) => {
        const blogs = manager.getRepository(Blog);
        const latest = await blogs.findOne({ where: { id: blog.id, tenantId: data.tenantId, deletedAt: IsNull() }, lock: { mode: 'pessimistic_write' } });
        if (!latest || latest.imageUrl !== data.imageUrl || latest.imageGenerateJobId !== jobId) return false;
        const images = new BlogImagesService(manager.getRepository(BlogImage));
        previous = await images.findDerivedUrls(latest.id);
        for (const image of nextImages) {
          await images.upsert(blog.id, image.kind, image.url, image.width, image.height, image.sizeBytes);
        }
        await blogs.update(blog.id, { imageGenerateStatus: 'completed', imageGenerateError: null, imageGeneratedAt: new Date() });
        return true;
      });
      if (!published) {
        await this.deleteDerivedFiles(written);
        return;
      }
      await this.deleteDerivedFiles(
        previous.filter((url) => !written.includes(url)),
      );
    } catch (error) {
      await this.deleteDerivedFiles(written);
      const message =
        error instanceof Error && error.message
          ? error.message.slice(0, 500)
          : 'Blog images could not be generated.';
      await this.blogRepository.createQueryBuilder().update(Blog)
        .set({ imageGenerateStatus: 'failed', imageGenerateError: message })
        .where('id = :id AND "tenantId" = :tenantId AND "imageUrl" = :imageUrl AND "imageGenerateJobId" = :jobId', { id: data.blogId, tenantId: data.tenantId, imageUrl: data.imageUrl, jobId }).execute();
      throw error;
    }
  }
}
