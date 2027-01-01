import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Logger,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ConfigService } from '@nestjs/config';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthService } from './auth.service.js';
import { Public } from './decorators/index.js';
import { AuthGoogleNativeBody } from './dto/auth-google-native.body.js';

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  private logAuthFailure(action: string, error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack : undefined;
    this.logger.error(`${action}: ${message}`, stack);
  }

  @Public()
  @Get(':tenantId/google')
  async googleLogin(
    @Res() res: FastifyReply,
    @Param('tenantId') tenantId: string,
  ) {
    const authUrl = await this.authService.getGoogleAuthorizationUrl(tenantId);
    return res.redirect(authUrl, 302);
  }

  @Public()
  @Get('google')
  async googleLoginDefault(@Res() res: FastifyReply) {
    const authUrl = await this.authService.getGoogleAuthorizationUrl();
    return res.redirect(authUrl, 302);
  }

  @Public()
  @Get('google/callback')
  async googleCallback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Query('error') error: string,
    @Query('error_description') errorDescription: string,
    @Res() res: FastifyReply,
  ) {
    try {
      if (error) {
        throw new Error(errorDescription || error);
      }
      if (!code) {
        throw new Error('Authorization code not provided');
      }

      const { user, tenantId, sessionTenantId } =
        await this.authService.handleGoogleCallback(code, state);
      const oneTimeCode = await this.authService.createGoogleLoginExchangeCode(
        user,
        sessionTenantId,
      );

      const frontendUrl = this.configService.get<string>('FRONTEND_URL_LOGIN');
      if (!frontendUrl) {
        throw new Error('FRONTEND_URL_LOGIN is not configured');
      }

      const redirectUrl = new URL(frontendUrl);
      redirectUrl.searchParams.set('success', 'true');
      redirectUrl.searchParams.set('code', oneTimeCode);
      redirectUrl.searchParams.set('tenantId', tenantId);
      return res.redirect(redirectUrl.toString(), 302);
    } catch (err: any) {
      this.logAuthFailure('Google login callback failed', err);
      const frontendUrl = this.configService.get<string>('FRONTEND_URL_LOGIN');
      if (frontendUrl) {
        const redirectUrl = new URL(frontendUrl);
        redirectUrl.searchParams.set('success', 'false');
        redirectUrl.searchParams.set('error', err.message || 'Google login failed');
        return res.redirect(redirectUrl.toString(), 302);
      }
      res.status(400).send({
        success: false,
        message: 'Google login callback failed',
        error: err.message,
      });
    }
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('google/native')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async googleNative(
    @Body() body: AuthGoogleNativeBody,
    @Req() req: FastifyRequest,
  ) {
    const { user, ...session } = await this.authService.loginWithNativeGoogle(
      body.idToken,
      {
        deviceType: 'mobile',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      },
    );
    // Do not serialize the ORM entity: it contains the password hash and relations.
    return {
      ...session,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullname: user.fullname,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
      },
    };
  }

  @Public()
  @Post('google/exchange-code')
  async googleExchangeCode(@Body('code') code: string) {
    return this.authService.exchangeGoogleLoginCode(code);
  }

  @Public()
  @Post('exchange-code')
  async exchangeCode(@Body('code') code: string) {
    return this.authService.exchangeGoogleLoginCode(code);
  }
}
