import { InputType, Field } from '@nestjs/graphql';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
  MaxLength,
  Matches,
  IsUrl,
} from 'class-validator';

@InputType()
export class UserCreateInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(100)
  @Matches(/^[a-zA-Z0-9._-]+$/)
  username: string;

  @Field()
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @Field()
  @IsString()
  @IsNotEmpty({ message: 'First name wajib diisi.' })
  @MinLength(1)
  @MaxLength(255)
  firstName: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  lastName?: string;

  @Field()
  @IsString()
  @IsNotEmpty({ message: 'Phone wajib diisi.' })
  @MinLength(8)
  @MaxLength(20)
  @Matches(/^\+?[0-9][0-9\s-]{7,19}$/, {
    message: 'Nomor telepon tidak valid.',
  })
  phone: string;

  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false }) @MaxLength(2048)
  authorProfileUrl?: string | null;

  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(500)
  authorBio?: string | null;

  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(31) @Matches(/^@?[A-Za-z0-9._]{1,30}$/)
  authorInstagramHandle?: string | null;

  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(16) @Matches(/^@?[A-Za-z0-9_]{1,15}$/)
  authorXHandle?: string | null;

  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(51) @Matches(/^@?[A-Za-z0-9.]{1,50}$/)
  authorFacebookHandle?: string | null;

  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(31) @Matches(/^@?[A-Za-z0-9._-]{3,30}$/)
  authorYouTubeHandle?: string | null;

  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(25) @Matches(/^@?[A-Za-z0-9._]{2,24}$/)
  authorTikTokHandle?: string | null;

  @Field({ nullable: true, defaultValue: 1 })
  @IsOptional()
  statusId?: number;

  @Field(() => [Number], { nullable: true })
  @IsOptional()
  roleIds?: number[];
}
