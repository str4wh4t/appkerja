import { Resolver, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { BlogTagsService } from '../blog-tags.service.js';
import { BlogTag } from '../entities/blog-tag.entity.js';
import { PermissionsGuard } from '../../auth/guards/index.js';
import { CurrentUser, Permissions } from '../../auth/decorators/index.js';
import { BlogTagCreateInput, BlogTagUpdateInput } from '../dto/index.js';
import { User } from '../../users/entities/user.entity.js';

@Resolver(() => BlogTag)
export class BlogTagsMutation {
  constructor(private readonly tagsService: BlogTagsService) {}

  @Mutation(() => BlogTag, { name: 'blogTagsCreate' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_tags.create')
  async create(
    @CurrentUser() currentUser: User,
    @Args('blogTagCreateInput') blogTagCreateInput: BlogTagCreateInput,
  ): Promise<BlogTag> {
    return this.tagsService.create(
      blogTagCreateInput,
      currentUser.activeTenantId,
    );
  }

  @Mutation(() => BlogTag, { name: 'blogTagsUpdate', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_tags.update')
  async update(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('blogTagUpdateInput') blogTagUpdateInput: BlogTagUpdateInput,
  ): Promise<BlogTag | null> {
    return this.tagsService.update(
      id,
      blogTagUpdateInput,
      currentUser.activeTenantId,
    );
  }

  @Mutation(() => Boolean, { name: 'blogTagsDelete' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_tags.delete')
  async remove(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<boolean> {
    await this.tagsService.remove(id, currentUser.activeTenantId);
    return true;
  }

  @Mutation(() => BlogTag, { name: 'blogTagsRestore', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_tags.restore')
  async restore(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<BlogTag | null> {
    return this.tagsService.restore(id, currentUser.activeTenantId);
  }
}
