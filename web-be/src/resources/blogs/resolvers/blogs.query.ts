import { Resolver, Query, Args, ID, ResolveField, Parent } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { BlogsService } from '../blogs.service.js';
import { BlogsAccessService } from '../blogs-access.service.js';
import { Blog } from '../entities/blog.entity.js';
import { BlogImage } from '../entities/blog-image.entity.js';
import { PermissionsGuard } from '../../auth/guards/index.js';
import { CurrentUser, Permissions } from '../../auth/decorators/index.js';
import { BlogPaginationInput, BlogPaginationResponse } from '../dto/index.js';
import { User } from '../../users/entities/user.entity.js';
import { UploadService } from '../../../storage/upload.service.js';

@Resolver(() => Blog)
export class BlogsQuery {
  constructor(
    private readonly blogsService: BlogsService,
    private readonly blogsAccess: BlogsAccessService,
    private readonly uploadService: UploadService,
  ) {}

  @Query(() => Boolean, { name: 'blogsFindCmsAccess' })
  async findCmsAccess(@CurrentUser() currentUser: User): Promise<boolean> {
    return this.blogsAccess.isDefaultTenant(currentUser?.activeTenantId);
  }

  @Query(() => Blog, { name: 'blogsFindOne', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.read')
  async findOne(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('isDeleted', {
      type: () => Boolean,
      nullable: true,
      defaultValue: false,
    })
    isDeleted?: boolean,
  ): Promise<Blog | null> {
    return this.blogsService.findOne(
      id,
      currentUser.activeTenantId,
      Boolean(isDeleted),
    );
  }

  @Query(() => BlogPaginationResponse, { name: 'blogsFindAllPaginated' })
  @UseGuards(PermissionsGuard)
  @Permissions('blogs.read')
  async findAllPaginated(
    @CurrentUser() currentUser: User,
    @Args('paginationInput', { nullable: true })
    paginationInput?: BlogPaginationInput,
  ): Promise<BlogPaginationResponse> {
    return this.blogsService.findAllPaginated(
      currentUser.activeTenantId,
      paginationInput?.page || 1,
      paginationInput?.limit || 10,
      paginationInput?.search,
      paginationInput?.sortBy || 'createdAt',
      paginationInput?.descending ?? true,
      paginationInput?.isDeleted ?? false,
      paginationInput?.status,
      paginationInput?.categoryId,
      paginationInput?.featured,
    );
  }

  @ResolveField(() => String, { nullable: true })
  async imageUrl(@Parent() row: Blog): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.imageUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async thumbnailUrl(@Parent() row: Blog): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.thumbnailUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async seoImageUrl(@Parent() row: Blog): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.seoImageUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async youtubeUrl(@Parent() row: Blog): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.youtubeUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async squareUrl(@Parent() row: Blog): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.squareUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async portraitUrl(@Parent() row: Blog): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.portraitUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async storyUrl(@Parent() row: Blog): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.storyUrl);
  }

  @ResolveField(() => [BlogImage])
  images(@Parent() row: Blog): BlogImage[] {
    return row.images ?? [];
  }
}

@Resolver(() => BlogImage)
export class BlogImagesQuery {
  constructor(private readonly uploadService: UploadService) {}

  @ResolveField(() => String)
  async url(@Parent() row: BlogImage): Promise<string> {
    return (
      (await this.uploadService.resolveStoredUploadUrl(row.url)) ?? row.url
    );
  }
}
