import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  CONTACT_SUBMISSION_EMAIL_MAX,
  CONTACT_SUBMISSION_HONEYPOT_MAX,
  CONTACT_SUBMISSION_MESSAGE_MAX,
  CONTACT_SUBMISSION_NAME_MAX,
  CONTACT_SUBMISSION_SUBJECT_MAX,
} from '../contact-submissions.constants.js';

@InputType()
export class ContactSubmissionCreateInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  tenantCode: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(CONTACT_SUBMISSION_NAME_MAX)
  submitterName: string;

  @Field()
  @IsEmail()
  @MaxLength(CONTACT_SUBMISSION_EMAIL_MAX)
  submitterEmail: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(CONTACT_SUBMISSION_SUBJECT_MAX)
  subject: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(CONTACT_SUBMISSION_MESSAGE_MAX)
  message: string;

  /** Hidden honeypot field; must stay empty for legitimate submissions. */
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(CONTACT_SUBMISSION_HONEYPOT_MAX)
  companyWebsite?: string | null;
}