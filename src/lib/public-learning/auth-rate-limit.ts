type Bucket = { attempts: number[] };

const buckets = new Map<string, Bucket>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

// Initial single-instance protection. Before horizontal scaling this must move to
// a shared store; the rollout guide treats that as a deployment gate.
export function consumePublicAuthAttempt(key: string) {
  const now = Date.now();
  const recent = (buckets.get(key)?.attempts ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_ATTEMPTS) return false;
  recent.push(now);
  buckets.set(key, { attempts: recent });

  if (buckets.size > 5_000) {
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.attempts.every((time) => now - time >= WINDOW_MS)) buckets.delete(bucketKey);
    }
  }
  return true;
}
