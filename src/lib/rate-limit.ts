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
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "local";
}

export function resetRateLimitKey(key: string): void {
  buckets.delete(key);
}
