import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from 'typeorm';
import { ObjectType, Field, ID } from '@nestjs/graphql';
import { SHARED_DB_SCHEMA } from '../../../../common/tenancy/schema-name.js';
import { BlogCategory } from '../../blog-categories/entities/blog-category.entity.js';
import { BlogTag } from '../../blog-tags/entities/blog-tag.entity.js';
import { BlogPostImage } from './blog-post-image.entity.js';
import type {
  BlogPostImageGenerateStatus,
  BlogPostStatus,
} from '../blog-posts.constants.js';
import { BLOG_SLUG_PATTERN } from '../../shared/blog-slug.constants.js';
import { blogContentColumn } from '../../shared/blog-content.js';

@ObjectType()
@Entity({ name: 'blog_posts', schema: SHARED_DB_SCHEMA })
@Index(['tenantId', 'slug'], { unique: true })
export class BlogPost {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  @Index()
  tenantId: string;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  @Index()
  blogCategoryId: string;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  @Index()
  authorUserId: string;

  @Field()
  @Column({ type: 'varchar', length: 200, nullable: false })
  title: string;

  @Field()
  @Column({ type: 'varchar', length: 180, nullable: false })
  slug: string;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 500, nullable: true })
  excerpt: string | null;

  @Field()
  @Column({ type: 'jsonb', nullable: false, transformer: blogContentColumn })
  content: string;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 500, nullable: true })
  imageUrl?: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 500, nullable: true })
  imageAlt: string | null;

  @Field(() => String, { nullable: true })
  thumbnailUrl?: string | null;

  @Field(() => String)
  @Column({ type: 'varchar', length: 20, nullable: false, default: 'draft' })
  status: BlogPostStatus;

  @Field()
  @Column({ type: 'boolean', default: false })
  featured: boolean;

  @Field()
  @Column({ type: 'boolean', default: true })
  commentsEnabled: boolean;

  @Field(() => Date, { nullable: true })
  @Column({ type: 'timestamptz', nullable: true })
  publishedAt: Date | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 200, nullable: true })
  seoTitle: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 300, nullable: true })
  seoDescription: string | null;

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

  @Field(() => [BlogPostImage])
  images: BlogPostImage[];

  @Field(() => String)
  @Column({ type: 'varchar', length: 20, nullable: false, default: 'idle' })
  imageGenerateStatus: BlogPostImageGenerateStatus;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 500, nullable: true })
  imageGenerateError: string | null;

  @Field(() => Date, { nullable: true })
  @Column({ type: 'timestamptz', nullable: true })
  imageGeneratedAt: Date | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  imageGenerateJobId: string | null;

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Field()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @Field(() => BlogCategory, { nullable: true })
  category?: BlogCategory | null;

  @Field(() => [BlogTag])
  tags?: BlogTag[];

  @Field(() => String, { nullable: true })
  authorName?: string | null;

  authorDisplayName?: string | null;
  authorUsername?: string | null;
  authorProfileUrl?: string | null;
  authorInstagramUrl?: string | null;
  authorXUrl?: string | null;
  authorFacebookUrl?: string | null;
  authorYouTubeUrl?: string | null;

  @Field(() => String, { nullable: true })
  authorTikTokUrl?: string | null;
}
