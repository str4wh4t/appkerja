import { Field, InputType } from '@nestjs/graphql';
import { IsOptional, IsString, Matches, MaxLength, ValidateIf } from 'class-validator';

@InputType()
export class TenantUpdateInput {
  @Field({ nullable: true })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Matches(/\S/, { message: 'Name is required.' })
  @MaxLength(255)
  name?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  publicContactPhone?: string | null;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  publicContactEmail?: string | null;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  publicContactAddress?: string | null;

  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(120)
  siteName?: string | null;

  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(500)
  siteDescription?: string | null;

  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(31) @Matches(/^@?[A-Za-z0-9._]{1,30}$/)
  siteInstagramHandle?: string | null;

  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(16) @Matches(/^@?[A-Za-z0-9_]{1,15}$/)
  siteXHandle?: string | null;

  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(51) @Matches(/^@?[A-Za-z0-9.]{1,50}$/)
  siteFacebookHandle?: string | null;

  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(31) @Matches(/^@?[A-Za-z0-9._-]{3,30}$/)
  siteYouTubeHandle?: string | null;

  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(25) @Matches(/^@?[A-Za-z0-9._]{2,24}$/)
  siteTikTokHandle?: string | null;
}
