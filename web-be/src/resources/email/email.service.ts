import {
  BadRequestException,
  Injectable,
  HttpException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { createHash, randomBytes } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import nodemailer, { type Transporter } from 'nodemailer';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import { UserStatus } from '../users/entities/user-status.entity.js';
import { AuthSession } from '../auth/entities/auth-session.entity.js';
import { RedisService } from '../../redis/redis.service.js';
import {
  EmailActionToken,
  type EmailActionPurpose,
} from './entities/email-action-token.entity.js';
import {
  EMAIL_DELIVERY_QUEUE,
  type EmailDeliveryJobData,
  type EmailDeliveryPurpose,
} from './email.constants.js';
import { readEmailRateLimits } from './email-rate-limit.js';

const EMAIL_RATE_LIMITS = readEmailRateLimits();

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: Transporter | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly redis: RedisService,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(UserStatus)
    private readonly statuses: Repository<UserStatus>,
    @InjectRepository(EmailActionToken)
    private readonly tokens: Repository<EmailActionToken>,
    @InjectRepository(AuthSession)
    private readonly sessions: Repository<AuthSession>,
    @InjectQueue(EMAIL_DELIVERY_QUEUE)
    private readonly deliveryQueue: Queue<EmailDeliveryJobData>,
  ) {}

  private getTransporter(): Transporter {
    if (this.transporter) return this.transporter;
    const host = this.config.get<string>('app.email.smtpHost') || 'localhost';
    const port = this.config.get<number>('app.email.smtpPort') || 1025;
    const user = this.config.get<string>('app.email.smtpUser') || '';
    const pass = this.config.get<string>('app.email.smtpPassword') || '';
    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: this.config.get<boolean>('app.email.smtpSecure') === true,
      ...(user ? { auth: { user, pass } } : {}),
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    });
    return this.transporter;
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (char) => {
      const entities: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      };
      return entities[char] || char;
    });
  }

  private getAppName(): string {
    return this.config.get<string>('app.appName')?.trim() || 'BlackPearl';
  }

  private getFrom(): { name: string; address: string } {
    const configuredFrom = this.config.get<string>('app.email.from')?.trim() || 'no-reply@localhost';
    const address = configuredFrom.match(/<([^>]+)>/)?.[1]?.trim() || configuredFrom;
    return { name: this.getAppName(), address };
  }

  private async send(options: {
    to: string;
    subject: string;
    actionUrl: string;
    heading: string;
    message: string;
    actionLabel: string;
    recipientName?: string | null;
  }): Promise<void> {
    const appName = this.getAppName();
    const recipientName = options.recipientName?.trim() || 'there';
    const ttlMinutes = Math.max(5, this.config.get<number>('app.email.tokenTtlMinutes') || 60);
    const safeName = this.escapeHtml(recipientName);
    const safeHeading = this.escapeHtml(options.heading);
    const safeMessage = this.escapeHtml(options.message);
    const safeActionUrl = this.escapeHtml(options.actionUrl);
    const safeActionLabel = this.escapeHtml(options.actionLabel);
    const safeAppName = this.escapeHtml(appName);
    const text = [
      `Hello ${recipientName},`,
      '',
      options.message,
      `This link expires in ${ttlMinutes} minutes and can only be used once.`,
      '',
      `${options.actionLabel}: ${options.actionUrl}`,
      '',
      'If you did not request this, no action is required. Your account remains unchanged.',
      '',
      appName,
    ].join('\n');
    const html = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
  <body style="margin:0;padding:0;background-color:#f2f5fa;color:#263247;font-family:Arial,Helvetica,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${safeHeading} — complete this secure action for your ${safeAppName} account.</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f2f5fa;">
      <tr><td align="center" style="padding:40px 16px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid #e1e7f0;border-radius:16px;overflow:hidden;">
          <tr><td style="padding:25px 36px;border-bottom:1px solid #e9edf4;">
            <div style="font-size:22px;line-height:28px;font-weight:700;letter-spacing:-0.3px;color:#347fd1;">${safeAppName}</div>
          </td></tr>
          <tr><td style="padding:36px;">
            <h1 style="margin:0 0 22px;font-size:25px;line-height:32px;font-weight:700;color:#172338;">${safeHeading}</h1>
            <p style="margin:0 0 16px;font-size:16px;line-height:25px;color:#344156;">Hello ${safeName},</p>
            <p style="margin:0 0 16px;font-size:16px;line-height:25px;color:#344156;">${safeMessage}</p>
            <p style="margin:0 0 26px;font-size:14px;line-height:22px;color:#667085;">This link expires in ${ttlMinutes} minutes and can only be used once.</p>
            <table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td style="border-radius:9px;background-color:#347fd1;">
              <a href="${safeActionUrl}" style="display:inline-block;padding:14px 22px;border:1px solid #347fd1;border-radius:9px;color:#ffffff;text-decoration:none;font-size:15px;line-height:20px;font-weight:700;">${safeActionLabel}</a>
            </td></tr></table>
            <p style="margin:27px 0 8px;font-size:13px;line-height:20px;color:#667085;">If the button does not work, copy and paste this link into your browser:</p>
            <p style="margin:0;overflow-wrap:anywhere;font-size:13px;line-height:20px;"><a href="${safeActionUrl}" style="color:#347fd1;">${safeActionUrl}</a></p>
            <div style="margin-top:28px;padding-top:20px;border-top:1px solid #e9edf4;">
              <p style="margin:0;font-size:14px;line-height:22px;color:#667085;">If you did not request this, no action is required. Your account remains unchanged.</p>
            </div>
          </td></tr>
          <tr><td style="padding:18px 36px;background-color:#f8f9fc;border-top:1px solid #e9edf4;">
            <p style="margin:0;font-size:12px;line-height:18px;color:#7b8494;">This is an automated message from ${safeAppName}. Please do not reply to this email.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
    try {
      await this.getTransporter().sendMail({
        from: this.getFrom(),
        to: options.to,
        subject: options.subject,
        text,
        html,
      });
    } catch (error) {
      this.logger.error(`Could not send transactional email (${options.subject}).`, error instanceof Error ? error.stack : undefined);
      throw new Error('Transactional email delivery failed.', { cause: error });
    }
  }

  private async issueToken(user: User, purpose: EmailActionPurpose): Promise<string> {
    const rawToken = randomBytes(32).toString('base64url');
    const ttlMinutes = Math.max(5, this.config.get<number>('app.email.tokenTtlMinutes') || 60);
    const expiresAt = new Date(Date.now() + ttlMinutes * 60_000);
    await this.tokens.update(
      { userId: user.id, purpose, consumedAt: IsNull() },
      { consumedAt: new Date() },
    );
    await this.tokens.save(
      this.tokens.create({
        userId: user.id,
        purpose,
        tokenHash: createHash('sha256').update(rawToken).digest('hex'),
        expiresAt,
        consumedAt: null,
      }),
    );
    return rawToken;
  }

  private async recentlyIssued(userId: string, purpose: EmailActionPurpose): Promise<boolean> {
    const previous = await this.tokens.findOne({
      where: { userId, purpose },
      order: { createdAt: 'DESC' },
    });
    const cooldownMs = EMAIL_RATE_LIMITS.targetCooldownSeconds * 1000;
    return Boolean(previous && Date.now() - previous.createdAt.getTime() < cooldownMs);
  }

  private actionUrl(path: string, token: string): string {
    const base = this.config.get<string>('app.email.frontendUrl') || 'http://localhost:4000';
    const url = new URL(path, `${base.replace(/\/$/, '')}/`);
    url.searchParams.set('token', token);
    return url.toString();
  }

  private async enqueueDelivery(userId: string, purpose: EmailDeliveryPurpose): Promise<void> {
    const cooldownMs = EMAIL_RATE_LIMITS.targetCooldownSeconds * 1000;
    const key = `email:send-cooldown:${purpose}:${userId}`;
    const claimed = await this.redis.setIfAbsent(key, '1', cooldownMs);
    if (claimed === false) {
      throw new HttpException(
        'An email was recently requested for this account. Please try again later.',
        429,
      );
    }
    try {
      await this.deliveryQueue.add(
        `Send ${purpose.replace('_', ' ')} email`,
        { userId, purpose },
        {
          attempts: 3,
          backoff: { type: 'exponential', delay: 5_000 },
          removeOnComplete: 100,
          removeOnFail: 100,
        },
      );
    } catch (error) {
      if (claimed === true) await this.redis.del(key);
      throw error;
    }
  }

  async processQueuedEmail(data: EmailDeliveryJobData): Promise<void> {
    const user = await this.users.findOne({
      where: { id: data.userId, deletedAt: IsNull() },
    });
    if (!user) return;
    if (data.purpose !== 'password_reset' && user.isEmailVerified) return;

    const token = await this.issueToken(user, data.purpose);
    const appName = this.getAppName();
    const copy = {
      activation: {
        subject: `Activate your ${appName} account`,
        path: '/auth/activate-account',
        heading: `Your ${appName} account is ready`,
        message: `Your account has been created in ${appName}. Set your password to activate it and get started.`,
        actionLabel: 'Activate account',
      },
      verification: {
        subject: `Verify your ${appName} email address`,
        path: '/auth/verify-email',
        heading: 'Verify your email address',
        message: `Please confirm this email address to complete verification for your ${appName} account.`,
        actionLabel: 'Verify email address',
      },
      password_reset: {
        subject: `Reset your ${appName} password`,
        path: '/auth/reset-password',
        heading: 'Password reset request',
        message: `We received a request to reset the password for your ${appName} account. Use the button below to choose a new password.`,
        actionLabel: 'Reset password',
      },
    } satisfies Record<EmailDeliveryPurpose, {
      subject: string;
      path: string;
      heading: string;
      message: string;
      actionLabel: string;
    }>;
    const email = copy[data.purpose];
    await this.send({
      to: user.email,
      subject: email.subject,
      actionUrl: this.actionUrl(email.path, token),
      heading: email.heading,
      message: email.message,
      actionLabel: email.actionLabel,
      recipientName: user.firstName || user.username,
    });
    if (data.purpose === 'activation') {
      await this.users.update(user.id, { activationEmailSentAt: new Date() });
    }
  }

  async sendActivation(user: User): Promise<void> {
    if (user.isEmailVerified) return;
    await this.enqueueDelivery(user.id, 'activation');
  }

  async requestVerification(userId: string): Promise<void> {
    const user = await this.users.findOne({ where: { id: userId, deletedAt: IsNull() } });
    if (!user || user.isEmailVerified) return;
    if (await this.recentlyIssued(user.id, 'verification')) return;
    await this.enqueueDelivery(user.id, 'verification');
  }

  async requestPasswordReset(email: string): Promise<void> {
    const user = await this.users.findOne({
      where: { email: email.trim().toLowerCase(), deletedAt: IsNull() },
    });
    if (!user) return;
    if (await this.recentlyIssued(user.id, 'password_reset')) return;
    try {
      await this.enqueueDelivery(user.id, 'password_reset');
    } catch {
      // Keep the public response identical for known and unknown addresses.
    }
  }

  private async getValidToken(rawToken: string, purpose: EmailActionPurpose): Promise<EmailActionToken> {
    const tokenHash = createHash('sha256').update(rawToken.trim()).digest('hex');
    const row = await this.tokens.findOne({
      where: { tokenHash, purpose, consumedAt: IsNull() },
      relations: { user: true },
    });
    if (!row || row.expiresAt.getTime() <= Date.now() || row.user.deletedAt) {
      throw new BadRequestException('This link is invalid or has expired. Request a new one.');
    }
    return row;
  }

  private async consumeToken(token: EmailActionToken): Promise<void> {
    const consumedAt = new Date();
    const result = await this.tokens.update(
      { id: token.id, consumedAt: IsNull(), expiresAt: MoreThan(consumedAt) },
      { consumedAt },
    );
    if (result.affected !== 1) {
      throw new BadRequestException('This link is invalid or has expired. Request a new one.');
    }
  }

  async activateAccount(rawToken: string, password: string): Promise<boolean> {
    const token = await this.getValidToken(rawToken, 'activation');
    const activeStatus = await this.statuses.findOne({ where: { code: 'active' } });
    if (!activeStatus) throw new NotFoundException('Active user status is not configured.');
    await this.consumeToken(token);
    const passwordHash = await bcrypt.hash(password, 12);
    await this.users.update(token.userId, {
      password: passwordHash,
      statusId: activeStatus.id,
      isEmailVerified: true,
      completedAt: new Date(),
    });
    return true;
  }

  async verifyEmail(rawToken: string): Promise<boolean> {
    const token = await this.getValidToken(rawToken, 'verification');
    await this.consumeToken(token);
    await this.users.update(token.userId, { isEmailVerified: true });
    return true;
  }

  async resetPassword(rawToken: string, password: string): Promise<boolean> {
    const token = await this.getValidToken(rawToken, 'password_reset');
    await this.consumeToken(token);
    const passwordHash = await bcrypt.hash(password, 12);
    await this.users.update(token.userId, { password: passwordHash });
    const activeSessions = await this.sessions.find({
      where: { userId: token.userId, revokedAt: IsNull() },
      select: ['id'],
    });
    await this.sessions.update(
      { userId: token.userId, revokedAt: IsNull() },
      { revokedAt: new Date(), refreshTokenHash: null },
    );
    if (this.redis.isAvailable()) {
      await Promise.all(activeSessions.map((session) => this.redis.del(`auth:session:${session.id}`)));
      await this.redis.delByPrefix(`user:${token.userId}`);
    }
    return true;
  }

  async sendPasswordResetForUser(user: User): Promise<boolean> {
    await this.enqueueDelivery(user.id, 'password_reset');
    return true;
  }

  /** Simple transactional body using the same shell as activation/reset emails (no CTA button). */
  async sendPlainTransactionalMessage(options: {
    to: string;
    subject: string;
    heading: string;
    message: string;
    recipientName?: string | null;
  }): Promise<void> {
    const appName = this.getAppName();
    const recipientName = options.recipientName?.trim() || 'there';
    const safeName = this.escapeHtml(recipientName);
    const safeHeading = this.escapeHtml(options.heading);
    const safeMessage = this.escapeHtml(options.message).replace(/\n/g, '<br />');
    const safeAppName = this.escapeHtml(appName);
    const text = [`Hello ${recipientName},`, '', options.message, '', appName].join('\n');
    const html = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
  <body style="margin:0;padding:0;background-color:#f2f5fa;color:#263247;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f2f5fa;">
      <tr><td align="center" style="padding:40px 16px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid #e1e7f0;border-radius:16px;overflow:hidden;">
          <tr><td style="padding:25px 36px;border-bottom:1px solid #e9edf4;">
            <div style="font-size:22px;line-height:28px;font-weight:700;letter-spacing:-0.3px;color:#347fd1;">${safeAppName}</div>
          </td></tr>
          <tr><td style="padding:36px;">
            <h1 style="margin:0 0 22px;font-size:25px;line-height:32px;font-weight:700;color:#172338;">${safeHeading}</h1>
            <p style="margin:0 0 16px;font-size:16px;line-height:25px;color:#344156;">Hello ${safeName},</p>
            <p style="margin:0;font-size:16px;line-height:25px;color:#344156;">${safeMessage}</p>
          </td></tr>
          <tr><td style="padding:18px 36px;background-color:#f8f9fc;border-top:1px solid #e9edf4;">
            <p style="margin:0;font-size:12px;line-height:18px;color:#7b8494;">This is an automated message from ${safeAppName}.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
    try {
      await this.getTransporter().sendMail({
        from: this.getFrom(),
        to: options.to,
        subject: options.subject,
        text,
        html,
      });
    } catch (error) {
      this.logger.error(
        `Could not send transactional email (${options.subject}).`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new Error('Transactional email delivery failed.', { cause: error });
    }
  }
}
