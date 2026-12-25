import { Resolver, Mutation, Args, ID } from '@nestjs/graphql';
import { Optional, UseGuards } from '@nestjs/common';
import { BlogPostsService } from '../blog-posts.service.js';
import { BlogPost } from '../entities/blog-post.entity.js';
import { PermissionsGuard } from '../../../auth/guards/index.js';
import { CurrentUser, Permissions } from '../../../auth/decorators/index.js';
import {
  BlogPostCreateInput,
  BlogPostImageUpdateInput,
  BlogPostImagesGenerateResult,
  BlogPostUpdateInput,
} from '../dto/index.js';
import { User } from '../../../users/entities/user.entity.js';
import { FileUpload, GraphQLUpload } from 'graphql-upload-ts';
import { OpenRouterSeoService } from '../../../seo/openrouter-seo.service.js';
import { SeoSuggestionType } from '../../../seo/seo-suggestion.type.js';
import { Throttle } from '@nestjs/throttler';
import { GraphqlThrottlerGuard } from '../../../auth/guards/graphql-throttler.guard.js';
import { readAiRateLimits } from '../../../seo/ai-rate-limit.js';

const AI_RATE_LIMITS = readAiRateLimits();

@Resolver(() => BlogPost)
export class BlogPostsMutation {
  constructor(
    private readonly blogsService: BlogPostsService,
    @Optional() private readonly seoService?: OpenRouterSeoService,
  ) {}

  @Mutation(() => SeoSuggestionType, { name: 'blogPostsGenerateSeo' })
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

  @Mutation(() => BlogPost, { name: 'blogPostsCreateWithImage' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.create')
  async createWithImage(
    @CurrentUser() user: User,
    @Args('blogPostCreateInput') input: BlogPostCreateInput,
    @Args('file', { type: () => GraphQLUpload, nullable: true }) file?: unknown,
  ): Promise<BlogPost> {
    return this.blogsService.saveWithImage(null, input, user, file ? await (file as Promise<FileUpload>) : null);
  }

  @Mutation(() => BlogPost, { name: 'blogPostsUpdateWithImage' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.update')
  async updateWithImage(
    @CurrentUser() user: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('blogPostUpdateInput') input: BlogPostUpdateInput,
    @Args('removeImage', { type: () => Boolean, defaultValue: false }) removeImage: boolean,
    @Args('file', { type: () => GraphQLUpload, nullable: true }) file?: unknown,
  ): Promise<BlogPost> {
    return this.blogsService.saveWithImage(id, input, user, file ? await (file as Promise<FileUpload>) : null, removeImage);
  }

  @Mutation(() => BlogPost, { name: 'blogPostsCreate' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.create')
  async create(
    @CurrentUser() currentUser: User,
    @Args('blogPostCreateInput') blogPostCreateInput: BlogPostCreateInput,
  ): Promise<BlogPost> {
    return this.blogsService.create(blogPostCreateInput, currentUser);
  }

  @Mutation(() => BlogPost, { name: 'blogPostsDuplicate' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.create')
  async duplicate(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<BlogPost> {
    return this.blogsService.duplicate(id, currentUser);
  }

  @Mutation(() => BlogPost, { name: 'blogPostsUpdate', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.update')
  async update(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('blogPostUpdateInput') blogPostUpdateInput: BlogPostUpdateInput,
  ): Promise<BlogPost | null> {
    return this.blogsService.update(id, blogPostUpdateInput, currentUser);
  }

  @Mutation(() => BlogPost, { name: 'blogPostsPublish', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.publish')
  async publish(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<BlogPost | null> {
    return this.blogsService.publish(id, currentUser);
  }

  @Mutation(() => BlogPost, { name: 'blogPostsUnpublish', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.publish')
  async unpublish(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<BlogPost | null> {
    return this.blogsService.unpublish(id, currentUser);
  }

  @Mutation(() => BlogPost, { name: 'blogPostsSetFeatured', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.update')
  async setFeatured(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('featured', { type: () => Boolean }) featured: boolean,
  ): Promise<BlogPost | null> {
    return this.blogsService.setFeatured(id, featured, currentUser.activeTenantId);
  }

  @Mutation(() => Boolean, { name: 'blogPostsDelete' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.delete')
  async remove(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<boolean> {
    await this.blogsService.remove(id, currentUser.activeTenantId);
    return true;
  }

  @Mutation(() => BlogPost, { name: 'blogPostsRestore', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.restore')
  async restore(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<BlogPost | null> {
    return this.blogsService.restore(id, currentUser.activeTenantId);
  }

  @Mutation(() => BlogPost, { name: 'blogPostsImageUpdate', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.update', 'blog_posts.create')
  async blogImageUpdate(
    @CurrentUser() currentUser: User,
    @Args('blogPostImageUpdateInput') blogPostImageUpdateInput: BlogPostImageUpdateInput,
  ): Promise<BlogPost | null> {
    const file = await blogPostImageUpdateInput.fileUpload;
    return this.blogsService.updateBlogPostImage(
      blogPostImageUpdateInput.id,
      file,
      currentUser.activeTenantId,
    );
  }

  @Mutation(() => BlogPost, { name: 'blogPostsImageDelete', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.update')
  async blogImageDelete(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<BlogPost | null> {
    return this.blogsService.deleteBlogPostImage(id, currentUser.activeTenantId);
  }

  @Mutation(() => BlogPost, { name: 'blogPostsSeoImageUpdate', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.update', 'blog_posts.create')
  async seoImageUpdate(
    @CurrentUser() currentUser: User,
    @Args('blogPostImageUpdateInput') blogPostImageUpdateInput: BlogPostImageUpdateInput,
  ): Promise<BlogPost | null> {
    const file = await blogPostImageUpdateInput.fileUpload;
    return this.blogsService.updateSeoImage(
      blogPostImageUpdateInput.id,
      file,
      currentUser.activeTenantId,
    );
  }

  @Mutation(() => BlogPostImagesGenerateResult, { name: 'blogPostsImagesGenerate' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.update')
  async imagesGenerate(
    @CurrentUser() currentUser: User,
    @Args('ids', { type: () => [ID] }) ids: string[],
  ): Promise<BlogPostImagesGenerateResult> {
    return this.blogsService.queueImageGenerate(
      ids,
      currentUser.activeTenantId,
    );
  }

  @Mutation(() => BlogPost, { name: 'blogPostsSeoImageDelete', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.update')
  async seoImageDelete(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<BlogPost | null> {
    return this.blogsService.deleteSeoImage(id, currentUser.activeTenantId);
  }
}
