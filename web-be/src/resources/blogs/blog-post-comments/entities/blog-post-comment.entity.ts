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
import type { BlogPostCommentStatus } from '../blog-post-comments.constants.js';

@ObjectType()
@Entity({ name: 'blog_post_comments', schema: SHARED_DB_SCHEMA })
@Index(['tenantId', 'createdAt'])
@Index(['blogPostId', 'status'])
export class BlogPostComment {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field(() => ID)
  @Column({ type: 'uuid' })
  tenantId: string;

  @Field(() => ID)
  @Column({ type: 'uuid' })
  blogPostId: string;

  @Field(() => ID, { nullable: true })
  @Column({ type: 'uuid', nullable: true })
  parentId: string | null;

  @Field(() => ID, { nullable: true })
  @Column({ type: 'uuid', nullable: true })
  authorUserId: string | null;

  @Field()
  @Column({ type: 'varchar', length: 200 })
  authorName: string;

  @Field()
  @Column({ type: 'varchar', length: 255 })
  authorEmail: string;

  @Field()
  @Column({ type: 'varchar', length: 2000 })
  body: string;

  @Field()
  @Column({ type: 'varchar', length: 20, default: 'pending' })
  status: BlogPostCommentStatus;

  @Field(() => Int)
  @Column({ type: 'int' })
  depth: number;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 45, nullable: true })
  ipAddress: string | null;

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Field()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @Field(() => Date, { nullable: true })
  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @Field(() => String, { nullable: true })
  postTitle?: string | null;

  @Field(() => String, { nullable: true })
  postSlug?: string | null;

  @Field(() => String, { nullable: true })
  parentAuthorName?: string | null;
}
