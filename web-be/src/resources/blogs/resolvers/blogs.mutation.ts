import { Resolver, Mutation, Args, ID } from '@nestjs/graphql';
import { Optional, UseGuards } from '@nestjs/common';
import { BlogsService } from '../blogs.service.js';
import { Blog } from '../entities/blog.entity.js';
import { PermissionsGuard } from '../../auth/guards/index.js';
import { CurrentUser, Permissions } from '../../auth/decorators/index.js';
import {
  BlogCreateInput,
  BlogImageUpdateInput,
  BlogImagesGenerateResult,
  BlogUpdateInput,
} from '../dto/index.js';
import { User } from '../../users/entities/user.entity.js';
import { FileUpload, GraphQLUpload } from 'graphql-upload-ts';
import { OpenRouterSeoService } from '../../seo/openrouter-seo.service.js';
import { SeoSuggestionType } from '../../seo/seo-suggestion.type.js';
import { Throttle } from '@nestjs/throttler';
import { GraphqlThrottlerGuard } from '../../auth/guards/graphql-throttler.guard.js';
import { readAiRateLimits } from '../../seo/ai-rate-limit.js';

const AI_RATE_LIMITS = readAiRateLimits();

@Resolver(() => Blog)
export class BlogsMutation {
  constructor(
    private readonly blogsService: BlogsService,
    @Optional() private readonly seoService?: OpenRouterSeoService,
  ) {}

  @Mutation(() => SeoSuggestionType, { name: 'blogsGenerateSeo' })
  @UseGuards(PermissionsGuard, GraphqlThrottlerGuard)
  @Permissions('ai.call')
  @Throttle({ default: { limit: AI_RATE_LIMITS.callMax, ttl: AI_RATE_LIMITS.windowMs } })
  generateSeo(
    @Args('title') title: string,
    @Args('content') content: string,
  ): Promise<SeoSuggestionType> {
    if (!this.seoService) throw new Error('SEO generation service is unavailable.');
    return this.seoService.generate(title, content);
  }

  @Mutation(() => Blog, { name: 'blogsCreateWithImage' })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.create')
  async createWithImage(
    @CurrentUser() user: User,
    @Args('blogCreateInput') input: BlogCreateInput,
    @Args('file', { type: () => GraphQLUpload, nullable: true }) file?: unknown,
  ): Promise<Blog> {
    return this.blogsService.saveWithImage(null, input, user, file ? await (file as Promise<FileUpload>) : null);
  }

  @Mutation(() => Blog, { name: 'blogsUpdateWithImage' })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.update')
  async updateWithImage(
    @CurrentUser() user: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('blogUpdateInput') input: BlogUpdateInput,
    @Args('removeImage', { type: () => Boolean, defaultValue: false }) removeImage: boolean,
    @Args('file', { type: () => GraphQLUpload, nullable: true }) file?: unknown,
  ): Promise<Blog> {
    return this.blogsService.saveWithImage(id, input, user, file ? await (file as Promise<FileUpload>) : null, removeImage);
  }

  @Mutation(() => Blog, { name: 'blogsCreate' })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.create')
  async create(
    @CurrentUser() currentUser: User,
    @Args('blogCreateInput') blogCreateInput: BlogCreateInput,
  ): Promise<Blog> {
    return this.blogsService.create(blogCreateInput, currentUser);
  }

  @Mutation(() => Blog, { name: 'blogsDuplicate' })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.create')
  async duplicate(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<Blog> {
    return this.blogsService.duplicate(id, currentUser);
  }

  @Mutation(() => Blog, { name: 'blogsUpdate', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.update')
  async update(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('blogUpdateInput') blogUpdateInput: BlogUpdateInput,
  ): Promise<Blog | null> {
    return this.blogsService.update(id, blogUpdateInput, currentUser);
  }

  @Mutation(() => Blog, { name: 'blogsPublish', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.publish')
  async publish(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<Blog | null> {
    return this.blogsService.publish(id, currentUser);
  }

  @Mutation(() => Blog, { name: 'blogsUnpublish', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.publish')
  async unpublish(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<Blog | null> {
    return this.blogsService.unpublish(id, currentUser);
  }

  @Mutation(() => Blog, { name: 'blogsSetFeatured', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.update')
  async setFeatured(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('featured', { type: () => Boolean }) featured: boolean,
  ): Promise<Blog | null> {
    return this.blogsService.setFeatured(id, featured, currentUser.activeTenantId);
  }

  @Mutation(() => Boolean, { name: 'blogsDelete' })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.delete')
  async remove(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<boolean> {
    await this.blogsService.remove(id, currentUser.activeTenantId);
    return true;
  }

  @Mutation(() => Blog, { name: 'blogsRestore', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.restore')
  async restore(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<Blog | null> {
    return this.blogsService.restore(id, currentUser.activeTenantId);
  }

  @Mutation(() => Blog, { name: 'blogsBlogImageUpdate', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.update', 'blogs.create')
  async blogImageUpdate(
    @CurrentUser() currentUser: User,
    @Args('blogImageUpdateInput') blogImageUpdateInput: BlogImageUpdateInput,
  ): Promise<Blog | null> {
    const file = await blogImageUpdateInput.fileUpload;
    return this.blogsService.updateBlogImage(
      blogImageUpdateInput.id,
      file,
      currentUser.activeTenantId,
    );
  }

  @Mutation(() => Blog, { name: 'blogsBlogImageDelete', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.update')
  async blogImageDelete(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<Blog | null> {
    return this.blogsService.deleteBlogImage(id, currentUser.activeTenantId);
  }

  @Mutation(() => Blog, { name: 'blogsSeoImageUpdate', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.update', 'blogs.create')
  async seoImageUpdate(
    @CurrentUser() currentUser: User,
    @Args('blogImageUpdateInput') blogImageUpdateInput: BlogImageUpdateInput,
  ): Promise<Blog | null> {
    const file = await blogImageUpdateInput.fileUpload;
    return this.blogsService.updateSeoImage(
      blogImageUpdateInput.id,
      file,
      currentUser.activeTenantId,
    );
  }

  @Mutation(() => BlogImagesGenerateResult, { name: 'blogsImagesGenerate' })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.update')
  async imagesGenerate(
    @CurrentUser() currentUser: User,
    @Args('ids', { type: () => [ID] }) ids: string[],
  ): Promise<BlogImagesGenerateResult> {
    return this.blogsService.queueImageGenerate(
      ids,
      currentUser.activeTenantId,
    );
  }

  @Mutation(() => Blog, { name: 'blogsSeoImageDelete', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.update')
  async seoImageDelete(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<Blog | null> {
    return this.blogsService.deleteSeoImage(id, currentUser.activeTenantId);
  }
}
