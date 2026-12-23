import { Resolver, Query, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { BlogCategoriesService } from '../blog-categories.service.js';
import { BlogCategory } from '../entities/blog-category.entity.js';
import { PermissionsGuard } from '../../auth/guards/index.js';
import { CurrentUser, Permissions } from '../../auth/decorators/index.js';
import {
  BlogCategoryPaginationInput,
  BlogCategoryPaginationResponse,
} from '../dto/index.js';
import { User } from '../../users/entities/user.entity.js';

@Resolver(() => BlogCategory)
export class BlogCategoriesQuery {
  constructor(private readonly categoriesService: BlogCategoriesService) {}

  @Query(() => BlogCategory, { name: 'blogCategoriesFindOne', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_categories.read')
  async findOne(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('isDeleted', {
      type: () => Boolean,
      nullable: true,
      defaultValue: false,
    })
    isDeleted?: boolean,
  ): Promise<BlogCategory | null> {
    return this.categoriesService.findOne(
      id,
      currentUser.activeTenantId,
      Boolean(isDeleted),
    );
  }

  @Query(() => BlogCategoryPaginationResponse, {
    name: 'blogCategoriesFindAllPaginated',
  })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_categories.read', 'blogs.read')
  async findAllPaginated(
    @CurrentUser() currentUser: User,
    @Args('paginationInput', { nullable: true })
    paginationInput?: BlogCategoryPaginationInput,
  ): Promise<BlogCategoryPaginationResponse> {
    return this.categoriesService.findAllPaginated(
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
