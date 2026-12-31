import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class PublicBlogCategoryCount {
  @Field()
  name: string;

  @Field(() => Int)
  count: number;
}

@ObjectType()
export class PublicBlogPostSummary {
  @Field()
  id: string;

  @Field()
  title: string;

  @Field()
  featured: boolean;

  @Field()
  commentsEnabled: boolean;

  @Field()
  slug: string;

  @Field(() => String, { nullable: true })
  excerpt: string | null;

  @Field(() => String, { nullable: true })
  content?: string | null;

  @Field(() => String, { nullable: true })
  authorName?: string | null;

  @Field(() => String, { nullable: true })
  authorDisplayName?: string | null;

  @Field(() => String, { nullable: true })
  authorUsername?: string | null;

  @Field(() => String, { nullable: true })
  authorProfileUrl?: string | null;

  @Field(() => String, { nullable: true })
  authorInstagramUrl?: string | null;

  @Field(() => String, { nullable: true })
  authorXUrl?: string | null;

  @Field(() => String, { nullable: true })
  authorFacebookUrl?: string | null;

  @Field(() => String, { nullable: true })
  authorYouTubeUrl?: string | null;

  @Field(() => String, { nullable: true })
  authorTikTokUrl?: string | null;

  @Field(() => Date, { nullable: true })
  publishedAt: Date | null;

  @Field(() => Date, { nullable: true })
  updatedAt?: Date | null;

  @Field(() => String, { nullable: true })
  seoTitle?: string | null;

  @Field(() => String, { nullable: true })
  seoDescription?: string | null;

  @Field(() => String, { nullable: true })
  imageAlt?: string | null;

  @Field(() => String, { nullable: true })
  thumbnailUrl: string | null;

  @Field(() => String, { nullable: true })
  imageUrl: string | null;

  @Field(() => String, { nullable: true })
  seoImageUrl?: string | null;

  @Field(() => String, { nullable: true })
  youtubeUrl?: string | null;

  @Field(() => String, { nullable: true })
  squareUrl?: string | null;

  @Field(() => String, { nullable: true })
  portraitUrl?: string | null;

  @Field(() => String, { nullable: true })
  storyUrl?: string | null;

  @Field(() => String, { nullable: true })
  landscape43Url?: string | null;

  @Field(() => String, { nullable: true })
  categoryName: string | null;

  @Field(() => [String])
  tags: string[];
}

@ObjectType()
export class PublicBlogPostPaginationResponse {
  @Field(() => [PublicBlogPostSummary])
  data: PublicBlogPostSummary[];

  @Field(() => [PublicBlogCategoryCount])
  categories: PublicBlogCategoryCount[];

  @Field(() => Int)
  total: number;

  @Field(() => Int)
  page: number;

  @Field(() => Int)
  limit: number;

  @Field(() => Int)
  totalPages: number;

  @Field()
  hasNextPage: boolean;

  @Field()
  hasPreviousPage: boolean;
}
