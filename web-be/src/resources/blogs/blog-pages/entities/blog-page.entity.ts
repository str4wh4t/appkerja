import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import { SHARED_DB_SCHEMA } from '../../../../common/tenancy/schema-name.js';
import { blogContentColumn } from '../../shared/blog-content.js';
import type { BlogPageStatus } from '../blog-pages.constants.js';
import type { BlogPageImageGenerateStatus } from '../blog-pages.constants.js';
import { BlogPageImage } from './blog-page-image.entity.js';

@ObjectType()
@Entity({ name: 'blog_pages', schema: SHARED_DB_SCHEMA })
@Index(['tenantId'])
@Index(['parentId'])
@Index(['authorUserId'])
export class BlogPage {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field(() => ID)
  @Column({ type: 'uuid' })
  tenantId: string;

  @Field(() => ID, { nullable: true })
  @Column({ type: 'uuid', nullable: true })
  parentId: string | null;

  @Field(() => ID)
  @Column({ type: 'uuid' })
  authorUserId: string;

  @Field()
  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Field()
  @Column({ type: 'varchar', length: 180 })
  slug: string;

  @Field()
  @Column({ type: 'jsonb', nullable: false, transformer: blogContentColumn })
  content: string;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 500, nullable: true })
  imageUrl: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 500, nullable: true })
  imageAlt: string | null;

  @Field(() => String, { nullable: true })
  thumbnailUrl?: string | null;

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

  @Field(() => [BlogPageImage])
  images: BlogPageImage[];

  @Field(() => String)
  @Column({ type: 'varchar', length: 20, default: 'idle' })
  imageGenerateStatus: BlogPageImageGenerateStatus;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 500, nullable: true })
  imageGenerateError: string | null;

  @Field(() => Date, { nullable: true })
  @Column({ type: 'timestamptz', nullable: true })
  imageGeneratedAt: Date | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  imageGenerateJobId: string | null;

  @Field()
  @Column({ type: 'varchar', length: 20, default: 'draft' })
  status: BlogPageStatus;

  @Field()
  @Column({ type: 'boolean', default: false })
  showInNavigation: boolean;

  @Field(() => Int)
  @Column({ type: 'int', default: 0 })
  navigationOrder: number;

  @Field(() => Date, { nullable: true })
  @Column({ type: 'timestamptz', nullable: true })
  publishedAt: Date | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 200, nullable: true })
  seoTitle: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 300, nullable: true })
  seoDescription: string | null;

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Field()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @Field(() => BlogPage, { nullable: true })
  parent?: BlogPage | null;

  @Field()
  path: string;

  @Field(() => String, { nullable: true })
  authorName?: string | null;
}
