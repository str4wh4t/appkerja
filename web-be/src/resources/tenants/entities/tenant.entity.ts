import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
  OneToMany,
  type Relation,
} from 'typeorm';
import { ObjectType, Field, ID } from '@nestjs/graphql';
import { User } from '../../users/entities/user.entity.js';
import type { UserTenant } from './user-tenant.entity.js';
import { SHARED_DB_SCHEMA } from '../../../common/tenancy/schema-name.js';
import { TenantFaviconRendition } from '../dto/tenant-favicon-rendition.type.js';
import { TenantLogoHorizontalRendition } from '../dto/tenant-logo-horizontal-rendition.type.js';

@ObjectType()
@Entity({ name: 'tenants', schema: SHARED_DB_SCHEMA })
@Index(['code'], { unique: true })
export class Tenant {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column({ type: 'varchar', length: 100, nullable: false, unique: true })
  code: string;

  @Field()
  @Column({ type: 'varchar', length: 255, nullable: false })
  name: string;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 50, nullable: true })
  publicContactPhone: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 255, nullable: true })
  publicContactEmail: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 500, nullable: true })
  publicContactAddress: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 120, nullable: true })
  siteName: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 500, nullable: true })
  siteDescription: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 2048, nullable: true })
  logoUrl: string | null;

  @Field(() => [TenantFaviconRendition])
  @Column({ type: 'jsonb', nullable: false, default: () => "'[]'::jsonb" })
  faviconRenditions: TenantFaviconRendition[];

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 2048, nullable: true })
  logoHorizontalUrl: string | null;

  @Field(() => [TenantLogoHorizontalRendition])
  @Column({ type: 'jsonb', nullable: false, default: () => "'[]'::jsonb" })
  logoHorizontalRenditions: TenantLogoHorizontalRendition[];

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 31, nullable: true })
  siteInstagramHandle: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 16, nullable: true })
  siteXHandle: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 51, nullable: true })
  siteFacebookHandle: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 31, nullable: true })
  siteYouTubeHandle: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 25, nullable: true })
  siteTikTokHandle: string | null;

  @OneToMany('UserTenant', 'tenant')
  memberships?: Relation<UserTenant[]>;

  @Field(() => [User])
  users?: User[];

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Field()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @Field(() => Date, { nullable: true })
  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
