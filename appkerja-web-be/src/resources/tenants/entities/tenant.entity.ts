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
  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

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
