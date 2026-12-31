export function resolveGraphqlRequestIp(req: Record<string, any> | undefined): string | null {
  if (!req) return null;
  if (typeof req.ip === 'string' && req.ip.trim()) {
    return req.ip.trim().slice(0, 45);
  }
  const forwardedFor = req.headers?.['x-forwarded-for'];
  if (forwardedFor) {
    const ip = Array.isArray(forwardedFor)
      ? forwardedFor[0]
      : String(forwardedFor).split(',')[0].trim();
    if (ip) return ip.slice(0, 45);
  }
  const realIp = req.headers?.['x-real-ip'];
  if (realIp) {
    const ip = Array.isArray(realIp) ? realIp[0] : String(realIp);
    if (ip.trim()) return ip.trim().slice(0, 45);
  }
  const remote = req.socket?.remoteAddress;
  if (typeof remote === 'string' && remote.trim()) {
    return remote.trim().slice(0, 45);
  }
  return null;
}
