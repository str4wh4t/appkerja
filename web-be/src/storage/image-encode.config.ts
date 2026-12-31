import { ConfigService } from '@nestjs/config';

/** Default kualitas JPEG turunan post dan page jika env kosong atau tidak valid. */
export const DEFAULT_IMAGE_JPEG_QUALITY = 85;

/**
 * Kualitas JPEG dari env `IMAGE_JPEG_QUALITY`.
 * Hanya bilangan bulat 1–100 yang dipakai; nilai lain kembali ke default 85.
 */
export function getImageJpegQualityFromConfig(
  configService: ConfigService,
): number {
  const raw = configService.get<string>('IMAGE_JPEG_QUALITY');
  const trimmed = raw != null ? String(raw).trim() : '';
  if (trimmed === '') {
    return DEFAULT_IMAGE_JPEG_QUALITY;
  }
  const parsed = Number(trimmed);
  if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 100) {
    return parsed;
  }
  return DEFAULT_IMAGE_JPEG_QUALITY;
}
