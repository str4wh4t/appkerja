export type EmailRateLimits = {
  publicRequestMax: number;
  authenticatedRequestMax: number;
  windowMs: number;
  targetCooldownSeconds: number;
};

function positiveInteger(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function readEmailRateLimits(
  env: NodeJS.ProcessEnv = process.env,
): EmailRateLimits {
  return {
    publicRequestMax: positiveInteger(env.EMAIL_PUBLIC_REQUEST_RATE_LIMIT_MAX, 5),
    authenticatedRequestMax: positiveInteger(
      env.EMAIL_AUTHENTICATED_REQUEST_RATE_LIMIT_MAX,
      5,
    ),
    windowMs: positiveInteger(env.EMAIL_RATE_LIMIT_WINDOW_MS, 60_000),
    targetCooldownSeconds: positiveInteger(env.EMAIL_TARGET_COOLDOWN_SECONDS, 60),
  };
}
