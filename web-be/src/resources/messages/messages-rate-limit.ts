export type MessagesRateLimits = {
  sendMax: number;
  windowMs: number;
};

/** Batas kirim surat internal. Tidak membaca AUTH_* atau RATE_LIMIT_MAX. */
export function readMessagesRateLimits(
  env: NodeJS.ProcessEnv = process.env,
): MessagesRateLimits {
  return {
    sendMax: parseInt(env.MESSAGES_SEND_RATE_LIMIT_MAX || '10', 10),
    windowMs: parseInt(env.MESSAGES_SEND_RATE_LIMIT_WINDOW_MS || '60000', 10),
  };
}
