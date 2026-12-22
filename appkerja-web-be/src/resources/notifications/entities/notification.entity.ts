import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { ObjectType, Field, ID } from '@nestjs/graphql';
import { SHARED_DB_SCHEMA } from '../../../common/tenancy/schema-name.js';

@ObjectType()
@Entity({ name: 'notifications', schema: SHARED_DB_SCHEMA })
@Index(['userId', 'readAt', 'createdAt'])
@Index(['sourceType', 'sourceId'])
export class Notification {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  userId: string;

  @Field()
  @Column({ type: 'varchar', length: 80, nullable: false })
  type: string;

  @Field()
  @Column({ type: 'varchar', length: 200, nullable: false })
  title: string;

  @Field(() => String, { nullable: true })
  @Column({ type: 'text', nullable: true })
  body: string | null;

  @Field()
  @Column({ type: 'varchar', length: 80, nullable: false })
  sourceType: string;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  sourceId: string;

  @Field(() => ID, { nullable: true })
  @Column({ type: 'uuid', nullable: true })
  tenantId: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 255, nullable: true })
  actionPath: string | null;

  @Field(() => Date, { nullable: true })
  @Column({ type: 'timestamptz', nullable: true })
  readAt: Date | null;

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
