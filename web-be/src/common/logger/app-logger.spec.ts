import { describe, expect, it } from 'bun:test';
import { DEFAULT_LOG_MAX_FILES, readLogMaxFiles } from './app-logger.js';

describe('readLogMaxFiles', () => {
  it('uses 30 days when the env key is missing', () => {
    expect(readLogMaxFiles({}, 'LOG_APP_MAX_FILES')).toBe(DEFAULT_LOG_MAX_FILES);
    expect(readLogMaxFiles({}, 'LOG_ERROR_MAX_FILES')).toBe('30d');
  });

  it('uses 30 days when the env key is blank', () => {
    expect(
      readLogMaxFiles({ LOG_APP_MAX_FILES: '  ' }, 'LOG_APP_MAX_FILES'),
    ).toBe('30d');
  });

  it('reads a day count from env', () => {
    expect(
      readLogMaxFiles({ LOG_APP_MAX_FILES: '14d' }, 'LOG_APP_MAX_FILES'),
    ).toBe('14d');
    expect(
      readLogMaxFiles({ LOG_ERROR_MAX_FILES: ' 2d ' }, 'LOG_ERROR_MAX_FILES'),
    ).toBe('2d');
  });

  it('rejects a value Winston would not treat as days', () => {
    expect(() =>
      readLogMaxFiles({ LOG_APP_MAX_FILES: '30' }, 'LOG_APP_MAX_FILES'),
    ).toThrow(/LOG_APP_MAX_FILES/);
  });
});
