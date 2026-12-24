import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Field, ID, ObjectType } from '@nestjs/graphql';
import { SHARED_DB_SCHEMA } from '../../../common/tenancy/schema-name.js';
import { blogBodyColumn } from '../../blogs/blog-body.js';
import type { CmsPageStatus } from '../pages.constants.js';
import type { CmsPageImageGenerateStatus } from '../pages.constants.js';
import { CmsPageImage } from './cms-page-image.entity.js';

@ObjectType()
@Entity({ name: 'pages', schema: SHARED_DB_SCHEMA })
@Index(['tenantId'])
@Index(['parentId'])
@Index(['authorUserId'])
export class CmsPage {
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
  @Column({ type: 'jsonb', nullable: false, transformer: blogBodyColumn })
  content: string;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 500, nullable: true })
  imageUrl: string | null;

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

  @Field(() => [CmsPageImage])
  images: CmsPageImage[];

  @Field(() => String)
  @Column({ type: 'varchar', length: 20, default: 'idle' })
  imageGenerateStatus: CmsPageImageGenerateStatus;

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
  status: CmsPageStatus;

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

  @Field(() => CmsPage, { nullable: true })
  parent?: CmsPage | null;

  @Field()
  path: string;

  @Field(() => String, { nullable: true })
  authorName?: string | null;
}
