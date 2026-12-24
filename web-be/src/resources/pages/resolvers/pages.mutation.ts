import { Args, ID, Mutation, Resolver } from '@nestjs/graphql';
import { Optional, UseGuards } from '@nestjs/common';
import { CmsPage } from '../entities/cms-page.entity.js';
import { PagesService } from '../pages.service.js';
import { PageCreateInput, PageUpdateInput } from '../dto/index.js';
import { PermissionsGuard } from '../../auth/guards/index.js';
import { CurrentUser, Permissions } from '../../auth/decorators/index.js';
import { User } from '../../users/entities/user.entity.js';
import { FileUpload, GraphQLUpload } from 'graphql-upload-ts';
import { PageImagesGenerateResult } from '../dto/page-images-generate-result.type.js';
import { OpenRouterSeoService } from '../../seo/openrouter-seo.service.js';
import { SeoSuggestionType } from '../../seo/seo-suggestion.type.js';
import { Throttle } from '@nestjs/throttler';
import { GraphqlThrottlerGuard } from '../../auth/guards/graphql-throttler.guard.js';
import { readAiRateLimits } from '../../seo/ai-rate-limit.js';

const AI_RATE_LIMITS = readAiRateLimits();

@Resolver(() => CmsPage)
export class PagesMutation {
  constructor(
    private readonly pagesService: PagesService,
    @Optional() private readonly seoService?: OpenRouterSeoService,
  ) {}

  @Mutation(() => SeoSuggestionType, { name: 'pagesGenerateSeo' })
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

  @Mutation(() => CmsPage, { name: 'pagesCreateWithImage' })
  @UseGuards(PermissionsGuard)
  @Permissions('pages.create')
  async createWithImage(
    @Args('pageCreateInput') input: PageCreateInput,
    @CurrentUser() user: User,
    @Args('file', { type: () => GraphQLUpload, nullable: true }) file?: unknown,
  ): Promise<CmsPage> {
    return this.pagesService.saveWithImage(null, input, user, file ? await (file as Promise<FileUpload>) : null);
  }

  @Mutation(() => CmsPage, { name: 'pagesUpdateWithImage' })
  @UseGuards(PermissionsGuard)
  @Permissions('pages.update')
  async updateWithImage(
    @Args('id', { type: () => ID }) id: string,
    @Args('pageUpdateInput') input: PageUpdateInput,
    @Args('removeImage', { type: () => Boolean, defaultValue: false }) removeImage: boolean,
    @CurrentUser() user: User,
    @Args('file', { type: () => GraphQLUpload, nullable: true }) file?: unknown,
  ): Promise<CmsPage> {
    return this.pagesService.saveWithImage(id, input, user, file ? await (file as Promise<FileUpload>) : null, removeImage);
  }

  @Mutation(() => PageImagesGenerateResult, { name: 'pagesImagesGenerate' })
  @UseGuards(PermissionsGuard)
  @Permissions('pages.update')
  imagesGenerate(
    @Args('ids', { type: () => [ID] }) ids: string[],
    @CurrentUser() user: User,
  ): Promise<PageImagesGenerateResult> {
    return this.pagesService.queueImageGenerate(ids, user.activeTenantId);
  }

  @Mutation(() => CmsPage, { name: 'pagesCreate' })
  @UseGuards(PermissionsGuard)
  @Permissions('pages.create')
  create(@Args('pageCreateInput') input: PageCreateInput, @CurrentUser() user: User): Promise<CmsPage> {
    return this.pagesService.create(input, user);
  }

  @Mutation(() => CmsPage, { name: 'pagesUpdate', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('pages.update')
  update(
    @Args('id', { type: () => ID }) id: string,
    @Args('pageUpdateInput') input: PageUpdateInput,
    @CurrentUser() user: User,
  ): Promise<CmsPage | null> {
    return this.pagesService.update(id, input, user);
  }

  @Mutation(() => CmsPage, { name: 'pagesPublish', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('pages.publish')
  publish(@Args('id', { type: () => ID }) id: string, @CurrentUser() user: User): Promise<CmsPage | null> {
    return this.pagesService.publish(id, user);
  }

  @Mutation(() => CmsPage, { name: 'pagesUnpublish', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('pages.publish')
  unpublish(@Args('id', { type: () => ID }) id: string, @CurrentUser() user: User): Promise<CmsPage | null> {
    return this.pagesService.unpublish(id, user);
  }

  @Mutation(() => Boolean, { name: 'pagesDelete' })
  @UseGuards(PermissionsGuard)
  @Permissions('pages.delete')
  async remove(@Args('id', { type: () => ID }) id: string, @CurrentUser() user: User): Promise<boolean> {
    await this.pagesService.remove(id, user.activeTenantId);
    return true;
  }

  @Mutation(() => CmsPage, { name: 'pagesRestore', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('pages.restore')
  restore(@Args('id', { type: () => ID }) id: string, @CurrentUser() user: User): Promise<CmsPage | null> {
    return this.pagesService.restore(id, user.activeTenantId);
  }
}
