// Simple in-memory sliding-window rate limiter for login attempts.
// Good fit for a single-instance self-hosted Next.js server; caps entries
// to avoid unbounded memory growth under sprayed usernames.

interface Bucket {
  attempts: number[];
}

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS = 10;
const MAX_BUCKETS = 1000;

const buckets = new Map<string, Bucket>();

function prune(now: number) {
  for (const [key, bucket] of buckets) {
    bucket.attempts = bucket.attempts.filter((t) => now - t < WINDOW_MS);
    if (bucket.attempts.length === 0) buckets.delete(key);
  }
  if (buckets.size > MAX_BUCKETS) {
    const excess = buckets.size - MAX_BUCKETS;
    const keys = buckets.keys();
    for (let i = 0; i < excess; i++) {
      const next = keys.next();
      if (!next.done) buckets.delete(next.value);
    }
  }
}

export function checkLoginRateLimit(key: string, now: number = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  prune(now);
  const bucket = buckets.get(key);
  if (!bucket) return { allowed: true, retryAfterSeconds: 0 };

  const recent = bucket.attempts.filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_ATTEMPTS) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));
    return { allowed: false, retryAfterSeconds };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLogin(key: string, now: number = Date.now()): void {
  prune(now);
  const bucket = buckets.get(key) ?? { attempts: [] };
  bucket.attempts.push(now);
  buckets.set(key, bucket);
}

export function clearLoginRateLimit(key: string): void {
  buckets.delete(key);
}
