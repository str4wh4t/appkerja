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
@Entity({ name: 'messages', schema: SHARED_DB_SCHEMA })
export class Message {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  @Index()
  threadId: string;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  tenantId: string;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  senderId: string;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  recipientId: string;

  @Field()
  @Column({ type: 'varchar', length: 200, nullable: false })
  subject: string;

  @Field()
  @Column({ type: 'text', nullable: false })
  body: string;

  @Field()
  @Column({ type: 'varchar', length: 20, nullable: false })
  status: string;

  @Field(() => Date, { nullable: true })
  @Column({ type: 'timestamptz', nullable: true })
  readAt: Date | null;

  @Field(() => Date, { nullable: true })
  @Column({ type: 'timestamptz', nullable: true })
  sentAt: Date | null;

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Field()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
