import { InputType, Field, ID } from '@nestjs/graphql';
import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { Allow } from 'class-validator';
import { FileUpload, GraphQLUpload } from 'graphql-upload-ts';
import {
  MESSAGE_BODY_MAX,
  MESSAGE_SUBJECT_MAX,
} from '../messages.constants.js';

@InputType()
export class MessageSaveDraftInput {
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  id?: string;

  @Field(() => ID)
  @IsUUID()
  recipientId: string;

  @Field()
  @IsString()
  @MaxLength(MESSAGE_SUBJECT_MAX)
  subject: string;

  @Field()
  @IsString()
  @MaxLength(MESSAGE_BODY_MAX)
  body: string;

  @Field(() => [GraphQLUpload], { nullable: true })
  @IsOptional()
  @Allow()
  attachments?: Promise<FileUpload>[];
}
