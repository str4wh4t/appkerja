import { describe, expect, it } from 'bun:test';
import { readMessagesRateLimits } from './messages-rate-limit.js';

describe('readMessagesRateLimits', () => {
  it('defaults to 10 sends per 60 seconds', () => {
    expect(readMessagesRateLimits({})).toEqual({
      sendMax: 10,
      windowMs: 60000,
    });
  });

  it('reads the messages env vars and ignores auth limits', () => {
    expect(
      readMessagesRateLimits({
        AUTH_LOGIN_RATE_LIMIT_MAX: '3',
        MESSAGES_SEND_RATE_LIMIT_MAX: '8',
        MESSAGES_SEND_RATE_LIMIT_WINDOW_MS: '15000',
      }),
    ).toEqual({
      sendMax: 8,
      windowMs: 15000,
    });
  });
});
