import { describe, expect, it } from 'bun:test';
import {
  DEFAULT_IMAGE_JPEG_QUALITY,
  getImageJpegQualityFromConfig,
} from './image-encode.config.js';

function config(value: string | undefined) {
  return {
    get: (key: string) => (key === 'IMAGE_JPEG_QUALITY' ? value : undefined),
  } as any;
}

describe('getImageJpegQualityFromConfig', () => {
  it('uses 85 when the env is missing or blank', () => {
    expect(getImageJpegQualityFromConfig(config(undefined))).toBe(
      DEFAULT_IMAGE_JPEG_QUALITY,
    );
    expect(getImageJpegQualityFromConfig(config(''))).toBe(85);
    expect(getImageJpegQualityFromConfig(config('  '))).toBe(85);
  });

  it('accepts an integer from 1 to 100', () => {
    expect(getImageJpegQualityFromConfig(config('1'))).toBe(1);
    expect(getImageJpegQualityFromConfig(config('90'))).toBe(90);
    expect(getImageJpegQualityFromConfig(config('100'))).toBe(100);
  });

  it('falls back to 85 for values outside 1-100 or non-integers', () => {
    expect(getImageJpegQualityFromConfig(config('0'))).toBe(85);
    expect(getImageJpegQualityFromConfig(config('101'))).toBe(85);
    expect(getImageJpegQualityFromConfig(config('85.5'))).toBe(85);
    expect(getImageJpegQualityFromConfig(config('high'))).toBe(85);
  });
});
