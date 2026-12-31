import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
  OneToMany,
  type Relation,
} from 'typeorm';
import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { UserStatus } from './user-status.entity.js';
import { Role } from '../../roles/entities/role.entity.js';
import { UserRole } from '../../user-roles/entities/user-role.entity.js';
import { Tenant } from '../../tenants/entities/tenant.entity.js';
import { computeUserFullname } from '../user-fullname.util.js';
import { computeNeedsGoogleProfileCompletion } from '../user-needs-google-profile-completion.util.js';
import { SHARED_DB_SCHEMA } from '../../../common/tenancy/schema-name.js';

@ObjectType()
@Entity({ name: 'users', schema: SHARED_DB_SCHEMA })
@Index(['email'], { unique: true })
@Index(['username'], { unique: true })
export class User {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column({ type: 'varchar', length: 100, nullable: false })
  username: string;

  @Field()
  @Column({ type: 'varchar', length: 255, nullable: false })
  email: string;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 255, nullable: true, unique: true })
  googleId: string | null;

  @Column({ type: 'varchar', length: 255, nullable: false })
  password: string;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 255, nullable: true })
  firstName: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 255, nullable: true })
  lastName: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 20, nullable: true })
  phone: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 255, nullable: true })
  avatarUrl: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 2048, nullable: true })
  authorProfileUrl: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 500, nullable: true })
  authorBio: string | null;

  /** Normalized platform usernames; the public API derives canonical URLs. */
  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 31, nullable: true })
  authorInstagramHandle: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 16, nullable: true })
  authorXHandle: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 51, nullable: true })
  authorFacebookHandle: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 31, nullable: true })
  authorYouTubeHandle: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 25, nullable: true })
  authorTikTokHandle: string | null;

  @Field(() => String, { nullable: true })
  get fullname(): string | null {
    return computeUserFullname(this.firstName, this.lastName);
  }

  @Field(() => Int)
  @Column({ type: 'int', nullable: false })
  statusId: number;

  @Field(() => UserStatus)
  @ManyToOne(() => UserStatus, { eager: true })
  @JoinColumn({ name: 'statusId' })
  status: Relation<UserStatus>;

  @Field()
  @Column({ type: 'boolean', default: false })
  isEmailVerified: boolean;

  @Field(() => Date, { nullable: true })
  @Column({ type: 'timestamptz', nullable: true })
  activationEmailSentAt: Date | null;

  @Field(() => Date, { nullable: true })
  @Column({ type: 'timestamptz', nullable: true })
  lastLoginAt: Date | null;

  @Field(() => Date, {
    nullable: true,
    description:
      'Waktu penyelesaian profil/registrasi. Null untuk akun Google yang belum onboarding.',
  })
  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @Field(() => Boolean, {
    description:
      'True jika akun Google dan belum menyelesaikan onboarding (wajib phone + username).',
  })
  get needsGoogleProfileCompletion(): boolean {
    return computeNeedsGoogleProfileCompletion({
      googleId: this.googleId,
      completedAt: this.completedAt,
    });
  }

  /**
   * Baris `user_roles`. `user_role_scopes` melekat ke baris ini.
   * Tidak di-expose sebagai field terpisah di luar relasi UserRole.
   */
  @OneToMany(() => UserRole, (userRole) => userRole.user)
  userRoles: Relation<UserRole[]>;

  /** Diisi menurut tenant aktif. Bukan relasi JoinTable. */
  @Field(() => [Role])
  roles?: Role[];

  /** Diisi dari membership `user_tenants`. Bukan relasi JoinTable. */
  @Field(() => [Tenant])
  tenants?: Tenant[];

  @Field(() => String, {
    nullable: true,
    description:
      'Role sesi dari JWT. Izin API mengikuti role ini pada tenant aktif.',
  })
  activeRoleCode?: string | null;

  @Field(() => String, {
    nullable: true,
    description: 'Tenant aktif dari claim JWT untuk konteks data tenancy.',
  })
  activeTenantId?: string | null;

  @Field(() => String, {
    nullable: true,
    description:
      'Unit sesi dari JWT bila role aktif punya scope. Null bila role itu mengakses semua unit di tenant.',
  })
  activeUnitId?: string | null;

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Field()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
