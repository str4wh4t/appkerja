import { Resolver, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { BlogCategoriesService } from '../blog-categories.service.js';
import { BlogCategory } from '../entities/blog-category.entity.js';
import { PermissionsGuard } from '../../auth/guards/index.js';
import { CurrentUser, Permissions } from '../../auth/decorators/index.js';
import {
  BlogCategoryCreateInput,
  BlogCategoryUpdateInput,
} from '../dto/index.js';
import { User } from '../../users/entities/user.entity.js';

@Resolver(() => BlogCategory)
export class BlogCategoriesMutation {
  constructor(private readonly categoriesService: BlogCategoriesService) {}

  @Mutation(() => BlogCategory, { name: 'blogCategoriesCreate' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_categories.create')
  async create(
    @CurrentUser() currentUser: User,
    @Args('blogCategoryCreateInput')
    blogCategoryCreateInput: BlogCategoryCreateInput,
  ): Promise<BlogCategory> {
    return this.categoriesService.create(
      blogCategoryCreateInput,
      currentUser.activeTenantId,
    );
  }

  @Mutation(() => BlogCategory, {
    name: 'blogCategoriesUpdate',
    nullable: true,
  })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_categories.update')
  async update(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('blogCategoryUpdateInput')
    blogCategoryUpdateInput: BlogCategoryUpdateInput,
  ): Promise<BlogCategory | null> {
    return this.categoriesService.update(
      id,
      blogCategoryUpdateInput,
      currentUser.activeTenantId,
    );
  }

  @Mutation(() => Boolean, { name: 'blogCategoriesDelete' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_categories.delete')
  async remove(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<boolean> {
    await this.categoriesService.remove(id, currentUser.activeTenantId);
    return true;
  }

  @Mutation(() => BlogCategory, {
    name: 'blogCategoriesRestore',
    nullable: true,
  })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_categories.restore')
  async restore(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<BlogCategory | null> {
    return this.categoriesService.restore(id, currentUser.activeTenantId);
  }
}
