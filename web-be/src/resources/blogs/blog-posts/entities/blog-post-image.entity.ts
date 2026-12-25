import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import { SHARED_DB_SCHEMA } from '../../../../common/tenancy/schema-name.js';

@ObjectType()
@Entity({ name: 'blog_post_images', schema: SHARED_DB_SCHEMA })
@Unique(['blogPostId', 'kind'])
export class BlogPostImage {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  @Index()
  blogPostId: string;

  @Field()
  @Column({ type: 'varchar', length: 40, nullable: false })
  kind: string;

  @Field()
  @Column({ type: 'varchar', length: 500, nullable: false })
  url: string;

  @Field(() => Int, { nullable: true })
  @Column({ type: 'int', nullable: true })
  width: number | null;

  @Field(() => Int, { nullable: true })
  @Column({ type: 'int', nullable: true })
  height: number | null;

  @Field(() => Int, { nullable: true })
  @Column({ type: 'int', nullable: true })
  sizeBytes: number | null;

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Field()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
