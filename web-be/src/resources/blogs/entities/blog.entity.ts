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
import { SHARED_DB_SCHEMA } from '../../../common/tenancy/schema-name.js';
import { BlogCategory } from './blog-category.entity.js';
import { BlogTag } from './blog-tag.entity.js';
import { BlogImage } from './blog-image.entity.js';
import type {
  BlogImageGenerateStatus,
  BlogStatus,
} from '../blogs.constants.js';
import { blogBodyColumn } from '../blog-body.js';

@ObjectType()
@Entity({ name: 'blogs', schema: SHARED_DB_SCHEMA })
@Index(['tenantId', 'slug'], { unique: true })
export class Blog {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  @Index()
  tenantId: string;

  @Field(() => ID, { nullable: true })
  @Column({ type: 'uuid', nullable: true })
  @Index()
  categoryId: string | null;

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
  @Column({ type: 'jsonb', nullable: false, transformer: blogBodyColumn })
  content: string;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 500, nullable: true })
  imageUrl?: string | null;

  @Field(() => String, { nullable: true })
  thumbnailUrl?: string | null;

  @Field()
  @Column({ type: 'varchar', length: 20, nullable: false, default: 'draft' })
  status: BlogStatus;

  @Field()
  @Column({ type: 'boolean', default: false })
  featured: boolean;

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

  @Field(() => [BlogImage])
  images: BlogImage[];

  @Field()
  @Column({ type: 'varchar', length: 20, nullable: false, default: 'idle' })
  imageGenerateStatus: BlogImageGenerateStatus;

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
}
