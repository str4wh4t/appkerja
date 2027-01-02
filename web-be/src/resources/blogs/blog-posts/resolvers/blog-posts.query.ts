import {
  Resolver,
  Query,
  Args,
  ID,
  ResolveField,
  Parent,
  ArgsType,
  Field,
  Int,
} from '@nestjs/graphql';
import { IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min } from 'class-validator';
import { UseGuards } from '@nestjs/common';
import { BlogPostsService } from '../blog-posts.service.js';
import { BlogAccessService } from '../../shared/blog-access.service.js';
import { BlogPost } from '../entities/blog-post.entity.js';
import { BlogPostImage } from '../entities/blog-post-image.entity.js';
import { PermissionsGuard } from '../../../auth/guards/index.js';
import { CurrentUser, Permissions } from '../../../auth/decorators/index.js';
import { BlogPostPaginationInput, BlogPostPaginationResponse } from '../dto/index.js';
import { User } from '../../../users/entities/user.entity.js';
import { UploadService } from '../../../../storage/upload.service.js';
import { Public } from '../../../auth/decorators/public.decorator.js';
import { PublicBlogPostPaginationResponse, PublicBlogPostSummary } from '../dto/public-blog-post-pagination-response.type.js';

@ArgsType()
class PublicBlogPostsPaginationArgs {
  @Field()
  @IsString()
  @Length(1, 100)
  tenantCode: string;

  @Field(() => Int, { defaultValue: 1 })
  @IsInt()
  @Min(1)
  page = 1;

  @Field(() => Int, { defaultValue: 10 })
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 10;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  categoryName?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @Length(3, 100)
  @Matches(/^[a-zA-Z0-9._-]+$/)
  authorUsername?: string;
}

@ArgsType()
class PublicBlogBySlugArgs {
  @Field()
  @IsString()
  @Length(1, 100)
  tenantCode: string;

  @Field()
  @IsString()
  @Length(1, 180)
  slug: string;
}

@Resolver(() => BlogPost)
export class BlogPostsQuery {
  constructor(
    private readonly blogsService: BlogPostsService,
    private readonly blogAccess: BlogAccessService,
    private readonly uploadService: UploadService,
  ) {}

  @Query(() => Boolean, { name: 'blogPostsFindAccess' })
  async findAccess(@CurrentUser() currentUser: User): Promise<boolean> {
    return this.blogAccess.isActiveTenant(currentUser?.activeTenantId);
  }

  @Query(() => BlogPost, { name: 'blogPostsFindOne', nullable: true })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.read')
  async findOne(
    @CurrentUser() currentUser: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('isDeleted', {
      type: () => Boolean,
      nullable: true,
      defaultValue: false,
    })
    isDeleted?: boolean,
  ): Promise<BlogPost | null> {
    return this.blogsService.findOne(
      id,
      currentUser.activeTenantId,
      Boolean(isDeleted),
    );
  }

  @Query(() => BlogPostPaginationResponse, { name: 'blogPostsFindAllPaginated' })
  @UseGuards(PermissionsGuard)
  @Permissions('blog_posts.read')
  async findAllPaginated(
    @CurrentUser() currentUser: User,
    @Args('paginationInput', { nullable: true })
    paginationInput?: BlogPostPaginationInput,
  ): Promise<BlogPostPaginationResponse> {
    return this.blogsService.findAllPaginated(
      currentUser.activeTenantId,
      paginationInput?.page || 1,
      paginationInput?.limit || 10,
      paginationInput?.search,
      paginationInput?.sortBy || 'createdAt',
      paginationInput?.descending ?? true,
      paginationInput?.isDeleted ?? false,
      paginationInput?.status,
      paginationInput?.blogCategoryId,
      paginationInput?.featured,
    );
  }

  @Query(() => PublicBlogPostPaginationResponse, { name: 'blogPostsFindPublicPublishedPaginated' })
  @Public()
  async findPublicPublishedPaginated(
    @Args() args: PublicBlogPostsPaginationArgs,
  ): Promise<PublicBlogPostPaginationResponse> {
    const result = await this.blogsService.findPublicPublishedPaginated(
      args.tenantCode,
      args.page,
      args.limit,
      args.search,
      args.categoryName,
      args.authorUsername,
    );
    return {
      ...result,
      data: result.data.map((blog) => ({
        id: blog.id,
        title: blog.title,
        slug: blog.slug,
        featured: blog.featured,
        commentsEnabled: blog.commentsEnabled !== false,
        excerpt: blog.excerpt,
        authorName: blog.authorName?.includes('@') ? 'BlackPearl' : blog.authorName ?? 'BlackPearl',
        authorDisplayName: blog.authorDisplayName,
        authorUsername: blog.authorUsername,
        authorProfileUrl: blog.authorProfileUrl,
        authorInstagramUrl: blog.authorInstagramUrl,
        authorXUrl: blog.authorXUrl,
        authorFacebookUrl: blog.authorFacebookUrl,
        authorYouTubeUrl: blog.authorYouTubeUrl,
        authorTikTokUrl: blog.authorTikTokUrl,
        publishedAt: blog.publishedAt,
        updatedAt: blog.updatedAt,
        seoTitle: blog.seoTitle,
        seoDescription: blog.seoDescription,
        imageAlt: blog.imageAlt,
        thumbnailUrl: blog.thumbnailUrl ?? null,
        imageUrl: blog.imageUrl ?? null,
        seoImageUrl: blog.seoImageUrl ?? null,
        youtubeUrl: blog.youtubeUrl ?? null,
        squareUrl: blog.squareUrl ?? null,
        portraitUrl: blog.portraitUrl ?? null,
        storyUrl: blog.storyUrl ?? null,
        landscape43Url: blog.landscape43Url ?? null,
        categoryName: blog.category?.name ?? null,
        tags: (blog.tags ?? []).map((tag) => tag.name),
      })),
    };
  }

  @Query(() => PublicBlogPostSummary, { name: 'blogPostsFindPublicPublishedBySlug', nullable: true })
  @Public()
  async findPublicPublishedBySlug(
    @Args() args: PublicBlogBySlugArgs,
  ): Promise<PublicBlogPostSummary | null> {
    const blog = await this.blogsService.findPublicPublishedBySlug(
      args.tenantCode,
      args.slug,
    );
    if (!blog) return null;
    return {
      id: blog.id,
      title: blog.title,
      slug: blog.slug,
      featured: blog.featured,
      commentsEnabled: blog.commentsEnabled !== false,
      excerpt: blog.excerpt,
      content: blog.content,
      authorName: blog.authorName?.includes('@') ? 'BlackPearl' : blog.authorName ?? 'BlackPearl',
      authorDisplayName: blog.authorDisplayName,
      authorUsername: blog.authorUsername,
      authorProfileUrl: blog.authorProfileUrl,
      authorInstagramUrl: blog.authorInstagramUrl,
      authorXUrl: blog.authorXUrl,
      authorFacebookUrl: blog.authorFacebookUrl,
      authorYouTubeUrl: blog.authorYouTubeUrl,
      authorTikTokUrl: blog.authorTikTokUrl,
      publishedAt: blog.publishedAt,
      updatedAt: blog.updatedAt,
      seoTitle: blog.seoTitle,
      seoDescription: blog.seoDescription,
      imageAlt: blog.imageAlt,
      thumbnailUrl: blog.thumbnailUrl ?? null,
      imageUrl: blog.imageUrl ?? null,
      seoImageUrl: blog.seoImageUrl ?? null,
      youtubeUrl: blog.youtubeUrl ?? null,
      squareUrl: blog.squareUrl ?? null,
      portraitUrl: blog.portraitUrl ?? null,
      storyUrl: blog.storyUrl ?? null,
      landscape43Url: blog.landscape43Url ?? null,
      categoryName: blog.category?.name ?? null,
      tags: (blog.tags ?? []).map((tag) => tag.name),
    };
  }

  @ResolveField(() => String, { nullable: true })
  async imageUrl(@Parent() row: BlogPost): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.imageUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async thumbnailUrl(@Parent() row: BlogPost): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.thumbnailUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async seoImageUrl(@Parent() row: BlogPost): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.seoImageUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async youtubeUrl(@Parent() row: BlogPost): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.youtubeUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async squareUrl(@Parent() row: BlogPost): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.squareUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async portraitUrl(@Parent() row: BlogPost): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.portraitUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async storyUrl(@Parent() row: BlogPost): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.storyUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async landscape43Url(@Parent() row: BlogPost): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.landscape43Url);
  }

  @ResolveField(() => [BlogPostImage])
  images(@Parent() row: BlogPost): BlogPostImage[] {
    return row.images ?? [];
  }
}

@Resolver(() => PublicBlogPostSummary)
export class PublicBlogPostSummaryQuery {
  constructor(private readonly uploadService: UploadService) {}

  @ResolveField(() => String, { nullable: true })
  async imageUrl(@Parent() row: PublicBlogPostSummary): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.imageUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async thumbnailUrl(@Parent() row: PublicBlogPostSummary): Promise<string | null> {
    return this.uploadService.resolveStoredUploadUrl(row.thumbnailUrl);
  }

  @ResolveField(() => String, { nullable: true })
  async seoImageUrl(@Parent() row: PublicBlogPostSummary): Promise<string | null> { return this.uploadService.resolveStoredUploadUrl(row.seoImageUrl); }
  @ResolveField(() => String, { nullable: true })
  async youtubeUrl(@Parent() row: PublicBlogPostSummary): Promise<string | null> { return this.uploadService.resolveStoredUploadUrl(row.youtubeUrl); }
  @ResolveField(() => String, { nullable: true })
  async squareUrl(@Parent() row: PublicBlogPostSummary): Promise<string | null> { return this.uploadService.resolveStoredUploadUrl(row.squareUrl); }
  @ResolveField(() => String, { nullable: true })
  async portraitUrl(@Parent() row: PublicBlogPostSummary): Promise<string | null> { return this.uploadService.resolveStoredUploadUrl(row.portraitUrl); }
  @ResolveField(() => String, { nullable: true })
  async storyUrl(@Parent() row: PublicBlogPostSummary): Promise<string | null> { return this.uploadService.resolveStoredUploadUrl(row.storyUrl); }
  @ResolveField(() => String, { nullable: true })
  async landscape43Url(@Parent() row: PublicBlogPostSummary): Promise<string | null> { return this.uploadService.resolveStoredUploadUrl(row.landscape43Url); }
}

@Resolver(() => BlogPostImage)
export class BlogPostImagesQuery {
  constructor(private readonly uploadService: UploadService) {}

  @ResolveField(() => String)
  async url(@Parent() row: BlogPostImage): Promise<string> {
    return (
      (await this.uploadService.resolveStoredUploadUrl(row.url)) ?? row.url
    );
  }
}
