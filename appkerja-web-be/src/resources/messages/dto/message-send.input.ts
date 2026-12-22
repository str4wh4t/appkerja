import { InputType, Field, ID } from '@nestjs/graphql';
import { Allow, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { FileUpload, GraphQLUpload } from 'graphql-upload-ts';
import {
  MESSAGE_BODY_MAX,
  MESSAGE_SUBJECT_MAX,
} from '../messages.constants.js';

@InputType()
export class MessageSendInput {
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  draftId?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  threadId?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  recipientId?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(MESSAGE_SUBJECT_MAX)
  subject?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(MESSAGE_BODY_MAX)
  body?: string;

  @Field(() => [GraphQLUpload], { nullable: true })
  @IsOptional()
  @Allow()
  attachments?: Promise<FileUpload>[];
}
