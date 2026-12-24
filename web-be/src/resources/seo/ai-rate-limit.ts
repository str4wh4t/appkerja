export type AiRateLimits = { callMax: number; windowMs: number };

function positiveInteger(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function readAiRateLimits(
  env: NodeJS.ProcessEnv = process.env,
): AiRateLimits {
  return {
    callMax: positiveInteger(env.AI_CALL_RATE_LIMIT_MAX, 10),
    windowMs: positiveInteger(env.AI_CALL_RATE_LIMIT_WINDOW_MS, 60_000),
  };
}
