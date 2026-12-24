import { Args, ID, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { CmsPage } from '../entities/cms-page.entity.js';
import { CmsPageImage } from '../entities/cms-page-image.entity.js';
import { PagesService } from '../pages.service.js';
import { PagePaginationInput, PagePaginationResponse } from '../dto/index.js';
import { PermissionsGuard } from '../../auth/guards/index.js';
import { CurrentUser, Permissions } from '../../auth/decorators/index.js';
import { User } from '../../users/entities/user.entity.js';
import { BlogsAccessService } from '../../blogs/blogs-access.service.js';
import { UploadService } from '../../../storage/upload.service.js';

@Resolver(() => CmsPage)
export class PagesQuery {
  constructor(
    private readonly pagesService: PagesService,
    private readonly cmsAccess: BlogsAccessService,
    private readonly uploadService: UploadService,
  ) {}

  @Query(() => Boolean, { name: 'pagesFindCmsAccess' })
  async findCmsAccess(@CurrentUser() user: User): Promise<boolean> {
    return this.cmsAccess.isActiveTenant(user?.activeTenantId);
  }

  @Query(() => CmsPage, { name: 'pagesFindOne', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('pages.read')
  findOne(
    @CurrentUser() user: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('isDeleted', { type: () => Boolean, nullable: true, defaultValue: false }) isDeleted?: boolean,
  ): Promise<CmsPage | null> {
    return this.pagesService.findOne(id, user.activeTenantId, Boolean(isDeleted));
  }

  @Query(() => PagePaginationResponse, { name: 'pagesFindAllPaginated' })
  @UseGuards(PermissionsGuard)
  @Permissions('pages.read')
  findAllPaginated(
    @CurrentUser() user: User,
    @Args('paginationInput', { nullable: true }) input?: PagePaginationInput,
  ): Promise<PagePaginationResponse> {
    return this.pagesService.findAllPaginated(user.activeTenantId, input);
  }

  @ResolveField(() => String, { nullable: true })
  async imageUrl(@Parent() page: CmsPage): Promise<string | null> {
    return page.imageUrl ? this.uploadService.resolveStoredUploadUrl(page.imageUrl) : null;
  }

  @ResolveField(() => String, { nullable: true })
  async thumbnailUrl(@Parent() page: CmsPage): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(page.thumbnailUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async seoImageUrl(@Parent() page: CmsPage): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(page.seoImageUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async youtubeUrl(@Parent() page: CmsPage): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(page.youtubeUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async squareUrl(@Parent() page: CmsPage): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(page.squareUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async portraitUrl(@Parent() page: CmsPage): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(page.portraitUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async storyUrl(@Parent() page: CmsPage): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(page.storyUrl);
  }

  @ResolveField(() => [CmsPageImage])
  images(@Parent() page: CmsPage): CmsPageImage[] {
    return page.images ?? [];
  }

  @ResolveField(() => String)
  async path(@Parent() page: CmsPage): Promise<string> {
    if (page.path) return page.path;
    const hydrated = await this.pagesService.findOne(page.id, page.tenantId);
    return hydrated?.path || `/${page.slug}`;
  }
}

@Resolver(() => CmsPageImage)
export class PageImagesQuery {
  constructor(private readonly uploadService: UploadService) {}

  @ResolveField(() => String)
  async url(@Parent() image: CmsPageImage): Promise<string> {
    return (await this.uploadService.resolveStoredUploadUrl(image.url)) ?? image.url;
  }
}
