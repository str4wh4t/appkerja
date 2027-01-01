import { afterEach, describe, expect, it, mock, spyOn } from 'bun:test';
import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { generateKeyPairSync, sign } from 'node:crypto';
import { OAuth2Client, type TokenPayload } from 'google-auth-library';
import { GoogleOauthService } from './google-oauth.service.js';

const androidAudience = '123-android.apps.googleusercontent.com';
const iosAudience = '123-ios.apps.googleusercontent.com';
const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
});

function googleToken(claims: Partial<TokenPayload> = {}) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const input = [
    encode({ alg: 'RS256', kid: 'test-key' }),
    encode({
      iss: 'https://accounts.google.com',
      aud: androidAudience,
      iat: now - 60,
      exp: now + 3600,
      sub: 'google-subject',
      email: 'account@gmail.com',
      email_verified: true,
      ...claims,
    }),
  ].join('.');
  return `${input}.${sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url')}`;
}

describe('native Google token verification', () => {
  function verifier(nativeClientIds = `${androidAudience}, ${iosAudience}`) {
    // Stub key retrieval only; the library still performs real verification.
    const certificates = spyOn(
      OAuth2Client.prototype,
      'getFederatedSignonCertsAsync',
    ).mockResolvedValue({
      certs: {
        'test-key': publicKey
          .export({ type: 'spki', format: 'pem' })
          .toString(),
      },
      format: 'PEM',
    } as Awaited<ReturnType<OAuth2Client['getFederatedSignonCertsAsync']>>);
    const service = new GoogleOauthService(
      new ConfigService({
        app: { google: { nativeClientIds, clientId: androidAudience } },
      }),
    );
    return { certificates, service };
  }

  afterEach(() => {
    mock.restore();
  });

  it('accepts a verified profile for each explicitly configured audience', async () => {
    const { service } = verifier();
    for (const aud of [androidAudience, iosAudience]) {
      await expect(
        service.verifyNativeIdToken(googleToken({ aud })),
      ).resolves.toMatchObject({
        sub: 'google-subject',
        email: 'account@gmail.com',
        email_verified: true,
      });
    }
  });

  it('rejects invalid signatures and claims without exposing the verifier error', async () => {
    const { service } = verifier();
    const [header, claims] = googleToken().split('.');
    const tokens = [
      `${header}.${claims}.invalid`,
      googleToken({ aud: 'other.apps.googleusercontent.com' }),
      googleToken({ iss: 'https://example.com' }),
      googleToken({ exp: Math.floor(Date.now() / 1000) - 1 }),
      googleToken({ iat: Math.floor(Date.now() / 1000) + 600 }),
      googleToken({ sub: '' }),
      googleToken({ email: undefined }),
      googleToken({ email_verified: false }),
    ];
    for (const token of tokens) {
      await expect(service.verifyNativeIdToken(token)).rejects.toThrow(
        /^Invalid Google ID token\.$/,
      );
    }
  });

  it('does not fetch keys or fall back to the browser client ID when disabled', async () => {
    for (const config of ['', `${androidAudience},malformed`]) {
      const { certificates, service } = verifier(config);
      await expect(
        service.verifyNativeIdToken(googleToken()),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(certificates).not.toHaveBeenCalled();
    }
  });
});
