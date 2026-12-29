import { BadRequestException } from '@nestjs/common';

export const SOCIAL_HANDLE_RULES = {
  instagram: { maxLength: 31, pattern: /^@?[A-Za-z0-9._]{1,30}$/ },
  x: { maxLength: 16, pattern: /^@?[A-Za-z0-9_]{1,15}$/ },
  facebook: { maxLength: 51, pattern: /^@?[A-Za-z0-9.]{1,50}$/ },
  youtube: { maxLength: 31, pattern: /^@?[A-Za-z0-9._-]{3,30}$/ },
  tiktok: { maxLength: 25, pattern: /^@?[A-Za-z0-9._]{2,24}$/ },
} as const;

export type SocialPlatform = keyof typeof SOCIAL_HANDLE_RULES;

export function normalizeSocialHandle(value: unknown, platform: SocialPlatform): string | null {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const rules = SOCIAL_HANDLE_RULES[platform];
  if (raw.length > rules.maxLength || !rules.pattern.test(raw)) {
    throw new BadRequestException(`Invalid ${platform} handle.`);
  }
  return raw;
}

export function socialHandleUrl(
  platform: SocialPlatform,
  handle: string | null | undefined,
): string | null {
  const value = String(handle ?? '').trim().replace(/^@/, '');
  if (!value) return null;
  const encoded = encodeURIComponent(value);
  switch (platform) {
    case 'instagram': return `https://www.instagram.com/${encoded}`;
    case 'x': return `https://x.com/${encoded}`;
    case 'facebook': return `https://www.facebook.com/${encoded}`;
    case 'youtube': return `https://www.youtube.com/@${encoded}`;
    case 'tiktok': return `https://www.tiktok.com/@${encoded}`;
  }
}
