import { Args, ID, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { BlogPage } from '../entities/blog-page.entity.js';
import { BlogPageImage } from '../entities/blog-page-image.entity.js';
import { BlogPagesService } from '../blog-pages.service.js';
import { BlogPagePaginationInput, BlogPagePaginationResponse } from '../dto/index.js';
import { PermissionsGuard } from '../../../auth/guards/index.js';
import { CurrentUser, Permissions } from '../../../auth/decorators/index.js';
import { User } from '../../../users/entities/user.entity.js';
import { BlogAccessService } from '../../shared/blog-access.service.js';
import { UploadService } from '../../../../storage/upload.service.js';

@Resolver(() => BlogPage)
export class BlogPagesQuery {
  constructor(
    private readonly blogPagesService: BlogPagesService,
    private readonly blogAccess: BlogAccessService,
    private readonly uploadService: UploadService,
  ) {}

  @Query(() => Boolean, { name: 'blogPagesFindAccess' })
  async findAccess(@CurrentUser() user: User): Promise<boolean> {
    return this.blogAccess.isActiveTenant(user?.activeTenantId);
  }

  @Query(() => BlogPage, { name: 'blogPagesFindOne', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_pages.read')
  findOne(
    @CurrentUser() user: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('isDeleted', { type: () => Boolean, nullable: true, defaultValue: false }) isDeleted?: boolean,
  ): Promise<BlogPage | null> {
    return this.blogPagesService.findOne(id, user.activeTenantId, Boolean(isDeleted));
  }

  @Query(() => BlogPagePaginationResponse, { name: 'blogPagesFindAllPaginated' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_pages.read')
  findAllPaginated(
    @CurrentUser() user: User,
    @Args('paginationInput', { nullable: true }) input?: BlogPagePaginationInput,
  ): Promise<BlogPagePaginationResponse> {
    return this.blogPagesService.findAllPaginated(user.activeTenantId, input);
  }

  @ResolveField(() => String, { nullable: true })
  async imageUrl(@Parent() page: BlogPage): Promise<string | null> {
    return page.imageUrl ? this.uploadService.resolveStoredUploadUrl(page.imageUrl) : null;
  }

  @ResolveField(() => String, { nullable: true })
  async thumbnailUrl(@Parent() page: BlogPage): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(page.thumbnailUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async seoImageUrl(@Parent() page: BlogPage): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(page.seoImageUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async youtubeUrl(@Parent() page: BlogPage): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(page.youtubeUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async squareUrl(@Parent() page: BlogPage): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(page.squareUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async portraitUrl(@Parent() page: BlogPage): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(page.portraitUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async storyUrl(@Parent() page: BlogPage): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(page.storyUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async landscape43Url(@Parent() page: BlogPage): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(page.landscape43Url);
  }

  @ResolveField(() => [BlogPageImage])
  images(@Parent() page: BlogPage): BlogPageImage[] {
    return page.images ?? [];
  }

  @ResolveField(() => String)
  async path(@Parent() page: BlogPage): Promise<string> {
    if (page.path) return page.path;
    const hydrated = await this.blogPagesService.findOne(page.id, page.tenantId);
    return hydrated?.path || `/${page.slug}`;
  }
}

@Resolver(() => BlogPageImage)
export class BlogPageImagesQuery {
  constructor(private readonly uploadService: UploadService) {}

  @ResolveField(() => String)
  async url(@Parent() image: BlogPageImage): Promise<string> {
    return (await this.uploadService.resolveStoredUploadUrl(image.url)) ?? image.url;
  }
}
