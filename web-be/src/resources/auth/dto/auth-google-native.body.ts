import { IsString, Matches, MaxLength } from 'class-validator';

export class AuthGoogleNativeBody {
  @IsString()
  @MaxLength(8192)
  @Matches(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$(?!\s)/)
  idToken: string;
}
