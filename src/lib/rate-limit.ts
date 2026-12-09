/**
 * Fixed-window counters held in process memory.
 *
 * Limits are per server instance: a deployment that runs several instances
 * lets an attacker multiply the allowance by the instance count. That is still
 * enough to stop credential stuffing and email flooding from a single client;
 * move to a shared store (Redis, a DB table) if the site outgrows one instance.
 *
 * Stored on globalThis so the server action and the /api/auth route handler,
 * which can load this module separately, share one set of counters.
 */

type Bucket = { count: number; resetAt: number }

const store = globalThis as typeof globalThis & { __rateLimitBuckets?: Map<string, Bucket> }
const buckets = (store.__rateLimitBuckets ??= new Map<string, Bucket>())

function live(key: string, now: number) {
  const bucket = buckets.get(key)
  if (bucket && bucket.resetAt <= now) {
    buckets.delete(key)
    return undefined
  }
  return bucket
}

function sweep(now: number) {
  if (buckets.size < 10_000) return
  for (const [key, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(key)
}

/** True when `key` has already used `max` hits in its current window. */
export function isLimited(key: string, max: number) {
  return (live(key, Date.now())?.count ?? 0) >= max
}

/** Records one hit against `key`, opening a new window if none is running. */
export function hit(key: string, windowMs: number) {
  const now = Date.now()
  sweep(now)
  const bucket = live(key, now)
  if (bucket) bucket.count++
  else buckets.set(key, { count: 1, resetAt: now + windowMs })
}

/** Checks and records in one step. Returns false when the request should be refused. */
export function consume(key: string, max: number, windowMs: number) {
  if (isLimited(key, max)) return false
  hit(key, windowMs)
  return true
}

export function clear(key: string) {
  buckets.delete(key)
}

/**
 * The client address as reported by the platform's proxy. Without a trusted
 * proxy in front this header can be forged, which is why login is also limited
 * per email address.
 */
export function clientIp(headers: Headers) {
  return (
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headers.get('x-real-ip') ||
    'unknown'
  )
}
