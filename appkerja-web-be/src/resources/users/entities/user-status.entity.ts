import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { ObjectType, Field, Int } from '@nestjs/graphql';
import { SHARED_DB_SCHEMA } from '../../../common/tenancy/schema-name.js';

@ObjectType()
@Entity({ name: 'user_statuses', schema: SHARED_DB_SCHEMA })
@Index(['code'], { unique: true })
export class UserStatus {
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

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Field()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
