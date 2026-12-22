import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { ObjectType, Field, Int, ID } from '@nestjs/graphql';
import { User } from '../../users/entities/user.entity.js';
import { Role } from '../../roles/entities/role.entity.js';
import { UserRoleScope } from './user-role-scope.entity.js';
import { Tenant } from '../../tenants/entities/tenant.entity.js';
import { SHARED_DB_SCHEMA } from '../../../common/tenancy/schema-name.js';

@ObjectType()
@Entity({ name: 'user_roles', schema: SHARED_DB_SCHEMA })
@Index(['userId', 'roleId', 'tenantId'], { unique: true })
export class UserRole {
  @Field(() => Int)
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  userId: string;

  @Field(() => Int)
  @Column({ type: 'int', nullable: false })
  roleId: number;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  @Index()
  tenantId: string;

  @Field(() => User, { nullable: true })
  @ManyToOne(() => User, (user) => user.userRoles, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;

  @Field(() => Role, { nullable: true })
  @ManyToOne(() => Role, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'roleId' })
  role?: Relation<Role>;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenantId' })
  tenant?: Relation<Tenant>;

  @Field(() => [UserRoleScope], { nullable: true })
  @OneToMany(() => UserRoleScope, (scope) => scope.userRole)
  userRoleScopes?: Relation<UserRoleScope[]>;

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
