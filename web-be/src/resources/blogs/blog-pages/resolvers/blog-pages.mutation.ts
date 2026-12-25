import { Args, ID, Mutation, Resolver } from '@nestjs/graphql';
import { Optional, UseGuards } from '@nestjs/common';
import { BlogPage } from '../entities/blog-page.entity.js';
import { BlogPagesService } from '../blog-pages.service.js';
import { BlogPageCreateInput, BlogPageUpdateInput } from '../dto/index.js';
import { PermissionsGuard } from '../../../auth/guards/index.js';
import { CurrentUser, Permissions } from '../../../auth/decorators/index.js';
import { User } from '../../../users/entities/user.entity.js';
import { FileUpload, GraphQLUpload } from 'graphql-upload-ts';
import { BlogPageImagesGenerateResult } from '../dto/blog-page-images-generate-result.type.js';
import { OpenRouterSeoService } from '../../../seo/openrouter-seo.service.js';
import { SeoSuggestionType } from '../../../seo/seo-suggestion.type.js';
import { Throttle } from '@nestjs/throttler';
import { GraphqlThrottlerGuard } from '../../../auth/guards/graphql-throttler.guard.js';
import { readAiRateLimits } from '../../../seo/ai-rate-limit.js';

const AI_RATE_LIMITS = readAiRateLimits();

@Resolver(() => BlogPage)
export class BlogPagesMutation {
  constructor(
    private readonly blogPagesService: BlogPagesService,
    @Optional() private readonly seoService?: OpenRouterSeoService,
  ) {}

  @Mutation(() => SeoSuggestionType, { name: 'blogPagesGenerateSeo' })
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

  @Mutation(() => BlogPage, { name: 'blogPagesCreateWithImage' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_pages.create')
  async createWithImage(
    @Args('blogPageCreateInput') input: BlogPageCreateInput,
    @CurrentUser() user: User,
    @Args('file', { type: () => GraphQLUpload, nullable: true }) file?: unknown,
  ): Promise<BlogPage> {
    return this.blogPagesService.saveWithImage(null, input, user, file ? await (file as Promise<FileUpload>) : null);
  }

  @Mutation(() => BlogPage, { name: 'blogPagesUpdateWithImage' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_pages.update')
  async updateWithImage(
    @Args('id', { type: () => ID }) id: string,
    @Args('blogPageUpdateInput') input: BlogPageUpdateInput,
    @Args('removeImage', { type: () => Boolean, defaultValue: false }) removeImage: boolean,
    @CurrentUser() user: User,
    @Args('file', { type: () => GraphQLUpload, nullable: true }) file?: unknown,
  ): Promise<BlogPage> {
    return this.blogPagesService.saveWithImage(id, input, user, file ? await (file as Promise<FileUpload>) : null, removeImage);
  }

  @Mutation(() => BlogPageImagesGenerateResult, { name: 'blogPagesImagesGenerate' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_pages.update')
  imagesGenerate(
    @Args('ids', { type: () => [ID] }) ids: string[],
    @CurrentUser() user: User,
  ): Promise<BlogPageImagesGenerateResult> {
    return this.blogPagesService.queueImageGenerate(ids, user.activeTenantId);
  }

  @Mutation(() => BlogPage, { name: 'blogPagesCreate' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_pages.create')
  create(@Args('blogPageCreateInput') input: BlogPageCreateInput, @CurrentUser() user: User): Promise<BlogPage> {
    return this.blogPagesService.create(input, user);
  }

  @Mutation(() => BlogPage, { name: 'blogPagesUpdate', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_pages.update')
  update(
    @Args('id', { type: () => ID }) id: string,
    @Args('blogPageUpdateInput') input: BlogPageUpdateInput,
    @CurrentUser() user: User,
  ): Promise<BlogPage | null> {
    return this.blogPagesService.update(id, input, user);
  }

  @Mutation(() => BlogPage, { name: 'blogPagesPublish', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_pages.publish')
  publish(@Args('id', { type: () => ID }) id: string, @CurrentUser() user: User): Promise<BlogPage | null> {
    return this.blogPagesService.publish(id, user);
  }

  @Mutation(() => BlogPage, { name: 'blogPagesUnpublish', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_pages.publish')
  unpublish(@Args('id', { type: () => ID }) id: string, @CurrentUser() user: User): Promise<BlogPage | null> {
    return this.blogPagesService.unpublish(id, user);
  }

  @Mutation(() => Boolean, { name: 'blogPagesDelete' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_pages.delete')
  async remove(@Args('id', { type: () => ID }) id: string, @CurrentUser() user: User): Promise<boolean> {
    await this.blogPagesService.remove(id, user.activeTenantId);
    return true;
  }

  @Mutation(() => BlogPage, { name: 'blogPagesRestore', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_pages.restore')
  restore(@Args('id', { type: () => ID }) id: string, @CurrentUser() user: User): Promise<BlogPage | null> {
    return this.blogPagesService.restore(id, user.activeTenantId);
  }
}
