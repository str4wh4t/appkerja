import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { ObjectType, Field, Int, ID } from '@nestjs/graphql';
import { Permission } from '../../permissions/entities/permission.entity.js';
import { SHARED_DB_SCHEMA } from '../../../common/tenancy/schema-name.js';

/** Kode role superadmin; tidak disertakan di `rolesFindAll` (matrix permission / daftar role UI). */
export const SUPERADMIN_ROLE_CODE = 'superadmin';

/** Kode role admin. Hanya superadmin yang boleh menetapkan role ini ke user lain. */
export const ADMIN_ROLE_CODE = 'admin';

@ObjectType()
export class RoleUnitScope {
  @Field(() => ID)
  unitId: string;

  @Field()
  label: string;
}

@ObjectType()
@Entity({ name: 'roles', schema: SHARED_DB_SCHEMA })
@Index(['code'], { unique: true })
export class Role {
  @Field(() => Int)
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Field()
  @Column({ type: 'varchar', length: 50, nullable: false, unique: true })
  code: string;

  @Field()
  @Column({ type: 'varchar', length: 100, nullable: false })
  name: string;

  @Field(() => String, { nullable: true })
  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Field()
  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  /** Diisi menurut tenant aktif. Bukan relasi JoinTable. */
  @Field(() => [Permission], { nullable: true })
  permissions?: Permission[];

  /** Unit pada penugasan role ini di tenant aktif. Kosong bila role tidak berscope. */
  @Field(() => [RoleUnitScope], { nullable: true })
  unitScopes?: RoleUnitScope[];

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Field()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
