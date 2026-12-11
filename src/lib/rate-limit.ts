/**
 * Lightweight sliding-window rate limiter for brute-force & spam protection (PRD §7.3).
 * ponytail: In-memory Map works cleanly on single-VPS Node deployment; swap to Redis/Upstash
 * atomic INCR+EXPIRE when scaling horizontally across multiple containers.
 */

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();

export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): { allowed: boolean; retryAfterSec: number; remaining: number } {
  const now = Date.now();
  const cutoff = now - params.windowMs;
  const existing = buckets.get(params.key);
  const active = existing
    ? existing.timestamps.filter((t) => t > cutoff)
    : [];

  if (active.length >= params.limit) {
    buckets.set(params.key, { timestamps: active });
    const oldest = active[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + params.windowMs - now) / 1000),
    );
    return { allowed: false, retryAfterSec, remaining: 0 };
  }

  active.push(now);
  buckets.set(params.key, { timestamps: active });

  // Periodic opportunistic pruning to prevent unbounded memory growth
  if (buckets.size > 2000) {
    for (const [k, b] of buckets) {
      if (b.timestamps.every((t) => t <= cutoff)) buckets.delete(k);
    }
  }

  return {
    allowed: true,
    retryAfterSec: 0,
    remaining: Math.max(0, params.limit - active.length),
  };
}

export function getClientIp(request: Request): string {
  // Prefer reverse-proxy real IP headers; use rightmost untrusted hop or first valid IP token
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1].slice(0, 64);
  }
  return "local";
}

export function resetRateLimitKey(key: string): void {
  buckets.delete(key);
}
