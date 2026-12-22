import { InputType, Field, Int } from '@nestjs/graphql';
import { IsIn, IsOptional, Min, Max } from 'class-validator';
import {
  MESSAGE_FOLDER_ALL,
  MESSAGE_FOLDER_DRAFT,
  MESSAGE_FOLDER_INBOX,
  MESSAGE_FOLDER_SENT,
} from '../messages.constants.js';

@InputType()
export class MessageThreadPaginationInput {
  @Field(() => Int, { nullable: true, defaultValue: 1 })
  @IsOptional()
  @Min(1)
  page?: number = 1;

  @Field(() => Int, { nullable: true, defaultValue: 10 })
  @IsOptional()
  @Min(1)
  @Max(250)
  limit?: number = 10;

  @Field({ nullable: true })
  @IsOptional()
  search?: string;

  @Field({ nullable: true, defaultValue: MESSAGE_FOLDER_INBOX })
  @IsOptional()
  @IsIn([
    MESSAGE_FOLDER_INBOX,
    MESSAGE_FOLDER_SENT,
    MESSAGE_FOLDER_DRAFT,
    MESSAGE_FOLDER_ALL,
  ])
  folder?: string = MESSAGE_FOLDER_INBOX;
}

@InputType()
export class MessageRecipientPaginationInput {
  @Field(() => Int, { nullable: true, defaultValue: 1 })
  @IsOptional()
  @Min(1)
  page?: number = 1;

  @Field(() => Int, { nullable: true, defaultValue: 100 })
  @IsOptional()
  @Min(1)
  @Max(250)
  limit?: number = 100;

  @Field({ nullable: true })
  @IsOptional()
  search?: string;
}
