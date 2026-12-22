import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { SHARED_DB_SCHEMA } from '../../../common/tenancy/schema-name.js';

@ObjectType()
@Entity({ name: 'message_attachments', schema: SHARED_DB_SCHEMA })
export class MessageAttachment {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field(() => ID)
  @Column({ type: 'uuid', nullable: false })
  @Index()
  messageId: string;

  @Field()
  @Column({ type: 'varchar', length: 255, nullable: false })
  fileName: string;

  @Field()
  @Column({ type: 'varchar', length: 100, nullable: false })
  mimeType: string;

  @Field(() => Int)
  @Column({ type: 'int', nullable: false })
  sizeBytes: number;

  @Column({ type: 'text', nullable: false })
  storageUrl: string;

  @Field(() => String, { nullable: true })
  url?: string | null;

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
