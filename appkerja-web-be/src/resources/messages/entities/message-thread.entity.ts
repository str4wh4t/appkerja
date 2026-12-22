import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { ObjectType, Field, ID } from '@nestjs/graphql';
import { SHARED_DB_SCHEMA } from '../../../common/tenancy/schema-name.js';

@ObjectType()
@Entity({ name: 'message_threads', schema: SHARED_DB_SCHEMA })
@Index(['tenantId', 'userLowId', 'userHighId'])
export class MessageThread {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  @Index()
  tenantId: string;

  @Column({ type: 'uuid', nullable: false })
  @Index()
  userLowId: string;

  @Column({ type: 'uuid', nullable: false })
  @Index()
  userHighId: string;

  @Field()
  @Column({ type: 'varchar', length: 200, nullable: false })
  subject: string;

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Field()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
