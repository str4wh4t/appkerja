import { Args, Context, ID, Mutation, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { BlogPostComment } from '../entities/blog-post-comment.entity.js';
import { BlogPostCommentsService } from '../blog-post-comments.service.js';
import {
  BlogPostCommentCreateInput,
  BlogPostCommentCreateResult,
  BlogPostCommentReplyInput,
  BlogPostCommentUpdateInput,
} from '../dto/index.js';
import { Public } from '../../../auth/decorators/public.decorator.js';
import { CurrentUser, Permissions } from '../../../auth/decorators/index.js';
import { PermissionsGuard } from '../../../auth/guards/permissions.guard.js';
import { GraphqlThrottlerGuard } from '../../../auth/guards/graphql-throttler.guard.js';
import { User } from '../../../users/entities/user.entity.js';
import {
  BLOG_POST_COMMENTS_CREATE_MAX,
  BLOG_POST_COMMENTS_CREATE_WINDOW_MS,
} from '../blog-post-comments.constants.js';
import { resolveGraphqlRequestIp } from '../blog-post-comment-request-ip.js';

@Resolver(() => BlogPostComment)
export class BlogPostCommentsMutation {
  constructor(
    private readonly blogPostCommentsService: BlogPostCommentsService,
  ) {}

  @Mutation(() => BlogPostCommentCreateResult, { name: 'blogPostCommentsCreate' })
  @Public()
  @UseGuards(GraphqlThrottlerGuard)
  @Throttle({
    default: {
      limit: BLOG_POST_COMMENTS_CREATE_MAX,
      ttl: BLOG_POST_COMMENTS_CREATE_WINDOW_MS,
    },
  })
  async create(
    @Args('blogPostCommentCreateInput') input: BlogPostCommentCreateInput,
    @Context() ctx: { req?: Record<string, any>; request?: Record<string, any> },
  ): Promise<BlogPostCommentCreateResult> {
    const row = await this.blogPostCommentsService.createFromPublic(
      input,
      resolveGraphqlRequestIp(ctx.req || ctx.request),
    );
    return { id: row.id };
  }

  @Mutation(() => BlogPostComment, { name: 'blogPostCommentsUpdate' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_post_comments.update')
  update(
    @CurrentUser() user: User,
    @Args('blogPostCommentUpdateInput') input: BlogPostCommentUpdateInput,
  ) {
    return this.blogPostCommentsService.update(user, input);
  }

  @Mutation(() => BlogPostComment, { name: 'blogPostCommentsApprove' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_post_comments.approve')
  approve(
    @CurrentUser() user: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('approved', { type: () => Boolean }) approved: boolean,
  ) {
    return this.blogPostCommentsService.approve(user, id, approved);
  }

  @Mutation(() => BlogPostComment, { name: 'blogPostCommentsReply' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_post_comments.reply')
  reply(
    @CurrentUser() user: User,
    @Args('blogPostCommentReplyInput') input: BlogPostCommentReplyInput,
  ) {
    return this.blogPostCommentsService.reply(user, input);
  }

  @Mutation(() => Boolean, { name: 'blogPostCommentsDelete' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_post_comments.delete')
  delete(@CurrentUser() user: User, @Args('id', { type: () => ID }) id: string) {
    return this.blogPostCommentsService.remove(user, id);
  }

  @Mutation(() => BlogPostComment, {
    name: 'blogPostCommentsRestore',
    nullable: true,
  })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_post_comments.restore')
  restore(
    @CurrentUser() user: User,
    @Args('id', { type: () => ID }) id: string,
  ) {
    return this.blogPostCommentsService.restore(user, id);
  }

  @Mutation(() => Boolean, { name: 'blogPostCommentsForceDelete' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_post_comments.force_delete')
  forceDelete(
    @CurrentUser() user: User,
    @Args('id', { type: () => ID }) id: string,
  ) {
    return this.blogPostCommentsService.forceDelete(user, id);
  }
}
