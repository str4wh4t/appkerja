import { Field, ID, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';
import { CONTACT_SUBMISSION_MESSAGE_MAX } from '../contact-submissions.constants.js';

@InputType()
export class ContactSubmissionReplyInput {
  @Field(() => ID)
  @IsUUID()
  id: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(CONTACT_SUBMISSION_MESSAGE_MAX)
  replyBody: string;
}