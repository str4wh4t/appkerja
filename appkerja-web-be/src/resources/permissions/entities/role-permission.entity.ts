import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Role } from '../../roles/entities/role.entity.js';
import { Permission } from './permission.entity.js';
import { Tenant } from '../../tenants/entities/tenant.entity.js';
import { SHARED_DB_SCHEMA } from '../../../common/tenancy/schema-name.js';

@Entity({ name: 'role_permissions', schema: SHARED_DB_SCHEMA })
@Index(['roleId', 'permissionId', 'tenantId'], { unique: true })
export class RolePermission {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ type: 'int', nullable: false })
  roleId: number;

  @Column({ type: 'int', nullable: false })
  permissionId: number;

  @Column({ type: 'uuid', nullable: false })
  @Index()
  tenantId: string;

  @ManyToOne(() => Role, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'roleId' })
  role?: Relation<Role>;

  @ManyToOne(() => Permission, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'permissionId' })
  permission?: Relation<Permission>;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenantId' })
  tenant?: Relation<Tenant>;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
