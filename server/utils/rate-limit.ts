import { createHash } from 'node:crypto'
import type { H3Event } from 'h3'
import { getRequestHeader } from 'h3'
import { apiError } from './errors'

interface RateLimitBucket {
  timestamps: number[]
  expiresAt: number
}

const MAX_BUCKETS = 10_000
const rateLimitStore = new Map<string, RateLimitBucket>()

function hashKey(raw: string): string {
  return createHash('sha256').update(raw).digest('hex').slice(0, 24)
}

function pruneExpiredBuckets(now: number): void {
  if (rateLimitStore.size < MAX_BUCKETS) return

  for (const [key, bucket] of rateLimitStore.entries()) {
    if (bucket.expiresAt <= now || bucket.timestamps.length === 0) {
      rateLimitStore.delete(key)
    }
  }

  // If still above cap after removing expired buckets, evict oldest entries
  while (rateLimitStore.size >= MAX_BUCKETS) {
    const oldestKey = rateLimitStore.keys().next().value
    if (!oldestKey) break
    rateLimitStore.delete(oldestKey)
  }
}

/**
 * Extracts an anonymized rate-limit key from the request IP (or fallback header)
 * without retaining or logging raw client IP addresses or PII.
 */
export function getRateLimitClientKey(event: H3Event, scope: string, extraKey?: string): string {
  const forwarded = getRequestHeader(event, 'x-forwarded-for')
  const firstForwardedIp = forwarded?.split(',')[0]?.trim()
  const realIp = getRequestHeader(event, 'x-real-ip')?.trim()
  const socketIp = event.node?.req?.socket?.remoteAddress?.trim()
  const ip = firstForwardedIp || realIp || socketIp || 'unknown'
  const normalizedExtra = extraKey ? extraKey.trim().toLowerCase() : ''
  return `${scope}:${hashKey(`${ip}:${normalizedExtra}`)}`
}

/**
 * Enforces an in-memory sliding-window rate limit per key.
 * Throws 429 rate_limited when attempts within windowMs reach maxRequests.
 */
export function assertRateLimit(key: string, maxRequests: number, windowMs: number, now = Date.now()): void {
  const windowStart = now - windowMs
  const existing = rateLimitStore.get(key)
  const activeTimestamps = existing
    ? existing.timestamps.filter(ts => ts > windowStart)
    : []

  if (activeTimestamps.length >= maxRequests) {
    rateLimitStore.set(key, {
      timestamps: activeTimestamps,
      expiresAt: now + windowMs,
    })
    throw apiError(429, 'rate_limited', 'Too many attempts. Please wait a moment and try again.')
  }

  pruneExpiredBuckets(now)
  activeTimestamps.push(now)
  rateLimitStore.set(key, {
    timestamps: activeTimestamps,
    expiresAt: now + windowMs,
  })
}

export function resetRateLimits(): void {
  rateLimitStore.clear()
}
