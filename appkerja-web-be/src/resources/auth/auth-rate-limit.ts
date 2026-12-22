export type AuthRateLimits = {
  loginMax: number;
  refreshMax: number;
  windowMs: number;
};

/** Batas brute-force login/refresh. Tidak membaca RATE_LIMIT_MAX. */
export function readAuthRateLimits(
  env: NodeJS.ProcessEnv = process.env,
): AuthRateLimits {
  return {
    loginMax: parseInt(env.AUTH_LOGIN_RATE_LIMIT_MAX || '10', 10),
    refreshMax: parseInt(env.AUTH_REFRESH_RATE_LIMIT_MAX || '10', 10),
    windowMs: parseInt(env.AUTH_RATE_LIMIT_WINDOW_MS || '60000', 10),
  };
}
