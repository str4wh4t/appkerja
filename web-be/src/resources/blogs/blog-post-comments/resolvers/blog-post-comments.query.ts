import { Args, ID, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { BlogPostComment } from '../entities/blog-post-comment.entity.js';
import { BlogPostCommentsService } from '../blog-post-comments.service.js';
import {
  BlogPostCommentPaginationInput,
  BlogPostCommentPaginationResponse,
  PublicBlogPostCommentThread,
} from '../dto/index.js';
import { Public } from '../../../auth/decorators/public.decorator.js';
import { CurrentUser, Permissions } from '../../../auth/decorators/index.js';
import { PermissionsGuard } from '../../../auth/guards/permissions.guard.js';
import { User } from '../../../users/entities/user.entity.js';

@Resolver(() => BlogPostComment)
export class BlogPostCommentsQuery {
  constructor(
    private readonly blogPostCommentsService: BlogPostCommentsService,
  ) {}

  @Query(() => PublicBlogPostCommentThread, {
    name: 'blogPostCommentsFindPublicByPostSlug',
    nullable: true,
  })
  @Public()
  findPublicByPostSlug(
    @Args('tenantCode') tenantCode: string,
    @Args('slug') slug: string,
  ) {
    return this.blogPostCommentsService.findPublicByPostSlug(tenantCode, slug);
  }

  @Query(() => BlogPostCommentPaginationResponse, {
    name: 'blogPostCommentsFindAllPaginated',
  })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_post_comments.read')
  findAllPaginated(
    @CurrentUser() user: User,
    @Args('paginationInput', { nullable: true })
    paginationInput?: BlogPostCommentPaginationInput,
  ) {
    return this.blogPostCommentsService.findAllPaginated(user, paginationInput);
  }

  @Query(() => BlogPostComment, {
    name: 'blogPostCommentsFindOne',
    nullable: true,
  })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_post_comments.read')
  findOne(
    @CurrentUser() user: User,
    @Args('id', { type: () => ID }) id: string,
  ) {
    return this.blogPostCommentsService.findOne(user, id);
  }
}
