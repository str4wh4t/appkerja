import { Resolver, Mutation, Args, Context, Int } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from '../auth.service.js';
import { Public } from '../decorators/public.decorator.js';
import { CurrentUser, Permissions } from '../decorators/index.js';
import {
  AuthLoginInput,
  AuthChangePasswordInput,
  AuthSetActiveRoleInput,
  AuthSetActiveTenantInput,
  LoginResponse,
  AuthRefreshTokenInput,
  RefreshTokenResponse,
  AuthCompleteSsoOnboardingInput,
  AuthRevokeSessionInput,
  AuthRevokeAllSessionsInput,
} from '../dto/index.js';
import { PermissionsGuard } from '../guards/permissions.guard.js';
import { GraphqlThrottlerGuard } from '../guards/graphql-throttler.guard.js';
import { readAuthRateLimits } from '../auth-rate-limit.js';
import { User } from '../../users/entities/user.entity.js';
import { EmailService } from '../../email/email.service.js';
import { readEmailRateLimits } from '../../email/email-rate-limit.js';
import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { InputType, Field } from '@nestjs/graphql';

@InputType()
class AuthEmailInput {
  @Field()
  @IsEmail()
  email: string;
}

@InputType()
class AuthTokenPasswordInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  token: string;

  @Field()
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters.' })
  @Matches(/^(?=.*[0-9])(?=.*[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]).{8,}$/, {
    message: 'Password must include at least one number and one symbol.',
  })
  @MaxLength(128)
  password: string;
}

@InputType()
class AuthEmailTokenInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  token: string;
}

const {
  loginMax: AUTH_LOGIN_RATE_LIMIT_MAX,
  refreshMax: AUTH_REFRESH_RATE_LIMIT_MAX,
  windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
} = readAuthRateLimits();
const EMAIL_RATE_LIMITS = readEmailRateLimits();

@Resolver()
export class AuthMutation {
  constructor(
    private readonly authService: AuthService,
    private readonly emailService: EmailService,
  ) {}

  @Mutation(() => Boolean, { name: 'authRequestPasswordReset' })
  @Public()
  @UseGuards(GraphqlThrottlerGuard)
  @Throttle({ default: { limit: EMAIL_RATE_LIMITS.publicRequestMax, ttl: EMAIL_RATE_LIMITS.windowMs } })
  async authRequestPasswordReset(
    @Args('authEmailInput') input: AuthEmailInput,
  ): Promise<boolean> {
    await this.emailService.requestPasswordReset(input.email);
    return true;
  }

  @Mutation(() => Boolean, { name: 'authResetPassword' })
  @Public()
  @UseGuards(GraphqlThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: AUTH_RATE_LIMIT_WINDOW_MS } })
  async authResetPassword(
    @Args('authTokenPasswordInput') input: AuthTokenPasswordInput,
  ): Promise<boolean> {
    return this.emailService.resetPassword(input.token, input.password);
  }

  @Mutation(() => Boolean, { name: 'authActivateAccount' })
  @Public()
  @UseGuards(GraphqlThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: AUTH_RATE_LIMIT_WINDOW_MS } })
  async authActivateAccount(
    @Args('authTokenPasswordInput') input: AuthTokenPasswordInput,
  ): Promise<boolean> {
    return this.emailService.activateAccount(input.token, input.password);
  }

  @Mutation(() => Boolean, { name: 'authVerifyEmail' })
  @Public()
  @UseGuards(GraphqlThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: AUTH_RATE_LIMIT_WINDOW_MS } })
  async authVerifyEmail(
    @Args('authEmailTokenInput') input: AuthEmailTokenInput,
  ): Promise<boolean> {
    return this.emailService.verifyEmail(input.token);
  }

  @Mutation(() => Boolean, { name: 'authResendEmailVerification' })
  @UseGuards(GraphqlThrottlerGuard)
  @Throttle({ default: { limit: EMAIL_RATE_LIMITS.authenticatedRequestMax, ttl: EMAIL_RATE_LIMITS.windowMs } })
  async authResendEmailVerification(@CurrentUser() user: User): Promise<boolean> {
    await this.emailService.requestVerification(user.id);
    return true;
  }

  private extractClientMeta(ctx: any): {
    userAgent?: string | null;
    ipAddress?: string | null;
    deviceName?: string | null;
    deviceType?: string | null;
  } {
    const req = ctx?.req || ctx?.request;
    const headers = req?.headers ?? {};
    const userAgent = String(headers['user-agent'] || '').trim() || null;
    const forwardedFor = String(headers['x-forwarded-for'] || '')
      .split(',')[0]
      ?.trim();
    const ipAddress =
      forwardedFor ||
      String(req?.ip || req?.socket?.remoteAddress || '').trim() ||
      null;
    return {
      userAgent,
      ipAddress,
    };
  }

  @Mutation(() => LoginResponse)
  @Public() // Tandai sebagai public endpoint
  @UseGuards(GraphqlThrottlerGuard)
  @Throttle({
    default: {
      limit: AUTH_LOGIN_RATE_LIMIT_MAX,
      ttl: AUTH_RATE_LIMIT_WINDOW_MS,
    },
  })
  async authLogin(
    @Args('authLoginInput') authLoginInput: AuthLoginInput,
    @Context() ctx: any,
  ): Promise<LoginResponse> {
    return this.authService.loginWithCredentials(
      authLoginInput.usernameOrEmail,
      authLoginInput.password,
      this.extractClientMeta(ctx),
    );
  }

  @Mutation(() => LoginResponse, {
    name: 'authSetActiveRole',
    description:
      'Menerbitkan token baru untuk role dan unit yang dipilih pada tenant aktif. ' +
      'Izin API mengikuti role itu saja.',
  })
  async authSetActiveRole(
    @CurrentUser() currentUser: User,
    @Args('authSetActiveRoleInput')
    authSetActiveRoleInput: AuthSetActiveRoleInput,
  ): Promise<LoginResponse> {
    return this.authService.setActiveRole(
      currentUser as User & {
        impersonatedByUserId?: string;
        jwtSessionId?: string | null;
      },
      authSetActiveRoleInput.activeRoleCode,
      authSetActiveRoleInput.activeUnitId,
    );
  }

  @Mutation(() => LoginResponse, {
    name: 'authSetActiveTenant',
    description:
      'Menerbitkan token baru untuk tenant yang dipilih. Role dan unit sesi memakai kombinasi pertama pada tenant itu.',
  })
  async authSetActiveTenant(
    @CurrentUser() currentUser: User,
    @Args('authSetActiveTenantInput')
    authSetActiveTenantInput: AuthSetActiveTenantInput,
  ): Promise<LoginResponse> {
    return this.authService.setActiveTenant(
      currentUser as User & {
        impersonatedByUserId?: string;
        jwtSessionId?: string | null;
      },
      authSetActiveTenantInput.activeTenantId,
    );
  }

  @Mutation(() => Boolean, {
    name: 'authChangePassword',
    description:
      'Change password for the signed-in user. Requires current password. JWT only; no permission code.',
  })
  @UseGuards(GraphqlThrottlerGuard)
  @Throttle({
    default: {
      limit: 10,
      ttl: AUTH_RATE_LIMIT_WINDOW_MS,
    },
  })
  async authChangePassword(
    @CurrentUser() currentUser: User,
    @Args('authChangePasswordInput')
    authChangePasswordInput: AuthChangePasswordInput,
  ): Promise<boolean> {
    await this.authService.changePassword(
      currentUser,
      authChangePasswordInput.currentPassword,
      authChangePasswordInput.newPassword,
    );
    return true;
  }

  @Mutation(() => LoginResponse, {
    name: 'authCompleteSsoOnboarding',
    description:
      'Selesaikan onboarding SSO (first name wajib, last name opsional, phone, username). ' +
      'Hanya dengan access token purpose google_onboarding. Mengembalikan JWT penuh.',
  })
  async authCompleteSsoOnboarding(
    @CurrentUser() currentUser: User,
    @Args('authCompleteSsoOnboardingInput')
    input: AuthCompleteSsoOnboardingInput,
  ): Promise<LoginResponse> {
    return this.authService.completeSsoOnboarding(
      currentUser as User & {
        jwtPurpose?: string | null;
        jwtSessionId?: string | null;
      },
      input,
    );
  }

  @Mutation(() => RefreshTokenResponse)
  @Public() // Tandai sebagai public endpoint
  @UseGuards(GraphqlThrottlerGuard)
  @Throttle({
    default: {
      limit: AUTH_REFRESH_RATE_LIMIT_MAX,
      ttl: AUTH_RATE_LIMIT_WINDOW_MS,
    },
  })
  async authRefreshToken(
    @Args('authRefreshTokenInput') authRefreshTokenInput: AuthRefreshTokenInput,
  ): Promise<RefreshTokenResponse> {
    return this.authService.refreshToken(authRefreshTokenInput.refresh_token);
  }

  @Mutation(() => LoginResponse, {
    name: 'usersImpersonate',
    description:
      'Membuat token login baru sebagai user target (impersonate). Membutuhkan permission users.impersonate. Ditolak bila sesi sudah dalam mode impersonate.',
  })
  @UseGuards(PermissionsGuard)
  @Permissions('users.impersonate')
  async usersImpersonate(
    @Args('targetUserId') targetUserId: string,
    @CurrentUser() currentUser: User,
  ): Promise<LoginResponse> {
    return this.authService.impersonate(currentUser, targetUserId);
  }

  @Mutation(() => LoginResponse, {
    name: 'usersExitImpersonate',
    description:
      'Keluar dari mode impersonate dan kembali ke user asli (berdasarkan token impersonate aktif).',
  })
  async usersExitImpersonate(
    @CurrentUser() currentUser: User,
  ): Promise<LoginResponse> {
    return this.authService.exitImpersonation(
      currentUser as User & {
        impersonatedByUserId?: string;
        jwtSessionId?: string | null;
      },
    );
  }

  @Mutation(() => Boolean, {
    name: 'authRevokeSession',
    description: 'Revoke satu session perangkat milik user yang sedang login.',
  })
  async authRevokeSession(
    @CurrentUser() currentUser: User,
    @Args('authRevokeSessionInput') input: AuthRevokeSessionInput,
  ): Promise<boolean> {
    return this.authService.revokeSession(
      currentUser as User & { jwtSessionId?: string | null },
      input.sessionId,
    );
  }

  @Mutation(() => Int, {
    name: 'authRevokeAllSessions',
    description:
      'Revoke semua session perangkat milik user (opsional keep current session).',
  })
  async authRevokeAllSessions(
    @CurrentUser() currentUser: User,
    @Args('authRevokeAllSessionsInput') input: AuthRevokeAllSessionsInput,
  ): Promise<number> {
    return this.authService.revokeAllSessions(
      currentUser as User & { jwtSessionId?: string | null },
      input.keepCurrentSession !== false,
    );
  }

}
