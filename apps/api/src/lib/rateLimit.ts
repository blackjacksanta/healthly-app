import type { FastifyReply, FastifyRequest } from 'fastify';

interface Bucket {
  timestamps: number[];
}

export interface RateLimitOptions {
  max: number;
  windowMs: number;
  name: string;
}

/**
 * Lightweight sliding-window in-memory rate limiter.
 * Keyed by authenticated user id when available, otherwise client IP.
 */
export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, Bucket>();
  let lastPrune = Date.now();

  return async function rateLimitPreHandler(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> {
    const now = Date.now();

    // Periodically prune stale buckets to keep memory bounded
    if (now - lastPrune > options.windowMs * 2) {
      lastPrune = now;
      const cutoff = now - options.windowMs;
      for (const [key, bucket] of buckets.entries()) {
        if (bucket.timestamps.length === 0 || bucket.timestamps[bucket.timestamps.length - 1]! < cutoff) {
          buckets.delete(key);
        }
      }
    }

    const identity = request.authUser?.id ?? request.ip ?? 'unknown';
    const key = `${options.name}:${identity}`;
    const cutoff = now - options.windowMs;

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { timestamps: [] };
      buckets.set(key, bucket);
    }

    // Drop timestamps outside the window
    while (bucket.timestamps.length > 0 && bucket.timestamps[0]! <= cutoff) {
      bucket.timestamps.shift();
    }

    if (bucket.timestamps.length >= options.max) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((bucket.timestamps[0]! + options.windowMs - now) / 1000),
      );
      reply.header('Retry-After', String(retryAfterSec));
      return reply.status(429).send({
        error: 'Too Many Requests',
        message: `ส่งคำขอถี่เกินไป กรุณารอ ${retryAfterSec} วินาทีแล้วลองใหม่อีกครั้ง`,
        statusCode: 429,
      });
    }

    bucket.timestamps.push(now);
  };
}
