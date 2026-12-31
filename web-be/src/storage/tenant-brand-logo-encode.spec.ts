import { describe, expect, it } from 'bun:test';
import sharp from 'sharp';
import { encodeTenantBrandLogoPng } from './upload.service.js';

describe('encodeTenantBrandLogoPng', () => {
  it('keeps square logo pixels and transparency without a palette', async () => {
    const source = await sharp({
      create: {
        width: 512,
        height: 512,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([
        {
          input: await sharp({
            create: {
              width: 200,
              height: 200,
              channels: 4,
              background: { r: 12, g: 80, b: 160, alpha: 1 },
            },
          })
            .png()
            .toBuffer(),
          left: 156,
          top: 156,
        },
      ])
      .png()
      .toBuffer();

    const encoded = await encodeTenantBrandLogoPng(source, 512, 512, 512 * 512);
    const meta = await sharp(encoded).metadata();
    const before = await sharp(source).ensureAlpha().raw().toBuffer();
    const after = await sharp(encoded).ensureAlpha().raw().toBuffer();

    expect(meta.format).toBe('png');
    expect(meta.isPalette).toBe(false);
    expect(meta.width).toBe(512);
    expect(meta.height).toBe(512);
    expect(after.equals(before)).toBe(true);
    expect(after[3]).toBe(0);
  });

  it('resizes a horizontal logo without dropping source colors to a palette', async () => {
    const source = await sharp({
      create: {
        width: 1200,
        height: 300,
        channels: 4,
        background: { r: 20, g: 40, b: 60, alpha: 0.5 },
      },
    })
      .png()
      .toBuffer();

    const encoded = await encodeTenantBrandLogoPng(
      source,
      320,
      80,
      1200 * 300,
    );
    const meta = await sharp(encoded).metadata();

    expect(meta.format).toBe('png');
    expect(meta.isPalette).toBe(false);
    expect(meta.width).toBe(320);
    expect(meta.height).toBe(80);
    expect(meta.hasAlpha).toBe(true);
  });
});
