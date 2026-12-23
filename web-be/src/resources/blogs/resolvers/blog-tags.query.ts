import { Resolver, Query, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { BlogTagsService } from '../blog-tags.service.js';
import { BlogTag } from '../entities/blog-tag.entity.js';
import { PermissionsGuard } from '../../auth/guards/index.js';
import { CurrentUser, Permissions } from '../../auth/decorators/index.js';
import {
  BlogTagPaginationInput,
  BlogTagPaginationResponse,
} from '../dto/index.js';
import { User } from '../../users/entities/user.entity.js';

@Resolver(() => BlogTag)
export class BlogTagsQuery {
  constructor(private readonly tagsService: BlogTagsService) {}

  @Query(() => BlogTag, { name: 'blogTagsFindOne', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_tags.read')
  async findOne(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('isDeleted', {
      type: () => Boolean,
      nullable: true,
      defaultValue: false,
    })
    isDeleted?: boolean,
  ): Promise<BlogTag | null> {
    return this.tagsService.findOne(
      id,
      currentUser.activeTenantId,
      Boolean(isDeleted),
    );
  }

  @Query(() => BlogTagPaginationResponse, { name: 'blogTagsFindAllPaginated' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_tags.read', 'blogs.read')
  async findAllPaginated(
    @CurrentUser() currentUser: User,
    @Args('paginationInput', { nullable: true })
    paginationInput?: BlogTagPaginationInput,
  ): Promise<BlogTagPaginationResponse> {
    return this.tagsService.findAllPaginated(
      currentUser.activeTenantId,
      paginationInput?.page || 1,
      paginationInput?.limit || 10,
      paginationInput?.search,
      paginationInput?.sortBy || 'createdAt',
      paginationInput?.descending ?? true,
      paginationInput?.isDeleted ?? false,
    );
  }
}
