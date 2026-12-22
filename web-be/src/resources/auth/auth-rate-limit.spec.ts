import { describe, expect, it } from 'bun:test';
import { readAuthRateLimits } from './auth-rate-limit.js';

describe('readAuthRateLimits', () => {
  it('defaults to 10 attempts per 60 seconds', () => {
    expect(readAuthRateLimits({})).toEqual({
      loginMax: 10,
      refreshMax: 10,
      windowMs: 60000,
    });
  });

  it('reads the auth env vars and ignores the removed global limit', () => {
    expect(
      readAuthRateLimits({
        RATE_LIMIT_MAX: '100',
        RATE_LIMIT_WINDOW_MS: '1000',
        AUTH_LOGIN_RATE_LIMIT_MAX: '4',
        AUTH_REFRESH_RATE_LIMIT_MAX: '7',
        AUTH_RATE_LIMIT_WINDOW_MS: '30000',
      }),
    ).toEqual({
      loginMax: 4,
      refreshMax: 7,
      windowMs: 30000,
    });
  });
});
