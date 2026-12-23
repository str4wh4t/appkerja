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

@ObjectType()
@Entity({ name: 'blog_categories', schema: SHARED_DB_SCHEMA })
@Index(['tenantId', 'slug'], { unique: true })
export class BlogCategory {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  @Index()
  tenantId: string;

  @Field()
  @Column({ type: 'varchar', length: 100, nullable: false })
  name: string;

  @Field()
  @Column({ type: 'varchar', length: 120, nullable: false })
  slug: string;

  @Field(() => ID, { nullable: true })
  @Column({ type: 'uuid', nullable: true })
  parentId: string | null;

  @Field()
  @Column({ type: 'boolean', default: false })
  isDefault: boolean;

  @Field(() => String, { nullable: true })
  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Field()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
