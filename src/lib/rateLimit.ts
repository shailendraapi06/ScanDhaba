import "server-only";

import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { getRateLimitSalt } from "@/lib/env";
import type { CheckRateLimitResult } from "@/types/database";
import type { RateLimitRule } from "@/lib/rateLimitConfig";

export interface RateLimitCheckInput {
  rule: RateLimitRule;
  /** Raw identifier (token or IP); always hashed with RATE_LIMIT_SALT before use. */
  value: string;
}

export type RateLimitOutcome =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number };

// In-memory fixed-window store (best-effort per serverless instance for cheap read endpoints).
const MEMORY_MAX_KEYS = 5000;
const memoryStore = new Map<string, { count: number; expiresAtMs: number }>();

/**
 * Extracts the best client IP header on Vercel / proxies.
 * Prefers x-vercel-forwarded-for, then x-real-ip, then first entry of x-forwarded-for.
 */
export function getClientIp(request: NextRequest): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for")?.trim();
  if (vercelIp) {
    return vercelIp.split(",")[0].trim() || "unknown";
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  const forwarded = request.headers.get("x-forwarded-for")?.trim();
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "unknown";
  }

  return "unknown";
}

/**
 * Computes SHA-256(RATE_LIMIT_SALT + value) hex truncated to 32 chars.
 * Raw tokens and raw IPs are never stored or logged.
 */
export function hashKeyPart(value: string): string {
  const salt = getRateLimitSalt();
  return createHash("sha256")
    .update(`${salt}:${value}`)
    .digest("hex")
    .slice(0, 32);
}

function buildBucketKey(scope: string, hashedPart: string): string {
  return `${scope}:${hashedPart}`.slice(0, 200);
}

function cleanupMemoryStore(nowMs: number): void {
  for (const [key, entry] of memoryStore.entries()) {
    if (entry.expiresAtMs <= nowMs) {
      memoryStore.delete(key);
    }
  }
  // If still over cap, evict oldest entries (Map preserves insertion order).
  if (memoryStore.size >= MEMORY_MAX_KEYS) {
    const excess = memoryStore.size - MEMORY_MAX_KEYS + 1;
    let removed = 0;
    for (const key of memoryStore.keys()) {
      memoryStore.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

/**
 * Best-effort in-memory fixed-window limiter for cheap read endpoints.
 * On serverless hosting (Vercel), limits are per running instance.
 */
export function limitMemory(
  key: string,
  limit: number,
  windowSeconds: number
): RateLimitOutcome {
  const nowMs = Date.now();
  const windowMs = windowSeconds * 1000;
  const windowStartMs = Math.floor(nowMs / windowMs) * windowMs;
  const expiresAtMs = windowStartMs + windowMs;
  const bucketKey = `${key}:${windowStartMs}`;

  if (memoryStore.size >= MEMORY_MAX_KEYS) {
    cleanupMemoryStore(nowMs);
  }

  const current = memoryStore.get(bucketKey);
  const nextCount = current && current.expiresAtMs > nowMs ? current.count + 1 : 1;
  memoryStore.set(bucketKey, { count: nextCount, expiresAtMs });

  if (nextCount > limit) {
    const retryAfterSeconds = Math.max(Math.ceil((expiresAtMs - nowMs) / 1000), 1);
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true };
}

/**
 * Shared PostgreSQL fixed-window limiter via public.check_rate_limit RPC.
 * FAIL OPEN: if the database call errors, logs a short warning (no secrets) and allows.
 */
export async function limitDb(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitOutcome> {
  try {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase.rpc("check_rate_limit", {
      p_key: key,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });

    if (error) {
      console.warn("Rate limit DB check failed (failing open):", error.code ?? "UNKNOWN");
      return { allowed: true };
    }

    const result = data as CheckRateLimitResult | null;
    if (!result || typeof result.allowed !== "boolean") {
      return { allowed: true };
    }

    if (!result.allowed) {
      const retry =
        typeof result.retry_after_seconds === "number" &&
        result.retry_after_seconds >= 1
          ? Math.ceil(result.retry_after_seconds)
          : Math.max(windowSeconds, 1);
      return { allowed: false, retryAfterSeconds: retry };
    }

    return { allowed: true };
  } catch {
    console.warn("Rate limit DB check threw (failing open)");
    return { allowed: true };
  }
}

/**
 * Runs all configured rate-limit checks and returns either allowed or the
 * strictest failure (longest retryAfterSeconds).
 * Fails open if RATE_LIMIT_SALT is misconfigured on a DB limiter so restaurants keep working.
 */
export async function enforceRateLimits(
  checks: RateLimitCheckInput[]
): Promise<RateLimitOutcome> {
  let strictestRetry = 0;

  // Attempt hashing once per check; fail open with warning if salt missing/invalid.
  let saltAvailable = true;
  try {
    getRateLimitSalt();
  } catch {
    saltAvailable = false;
    console.warn("RATE_LIMIT_SALT missing or too short — rate limiting disabled (failing open)");
  }
  if (!saltAvailable) {
    return { allowed: true };
  }

  for (const check of checks) {
    const key = buildBucketKey(check.rule.scope, hashKeyPart(check.value));
    const outcome =
      check.rule.store === "db"
        ? await limitDb(key, check.rule.limit, check.rule.windowSeconds)
        : limitMemory(key, check.rule.limit, check.rule.windowSeconds);

    if (!outcome.allowed && outcome.retryAfterSeconds > strictestRetry) {
      strictestRetry = outcome.retryAfterSeconds;
    }
  }

  if (strictestRetry > 0) {
    return { allowed: false, retryAfterSeconds: strictestRetry };
  }

  return { allowed: true };
}

/**
 * Standard HTTP 429 response for rate-limited public endpoints.
 */
export function rateLimitedResponse(retryAfterSeconds: number): NextResponse {
  const safeRetry = Math.max(1, Math.ceil(retryAfterSeconds));
  return NextResponse.json(
    {
      error: "RATE_LIMITED",
      retry_after_seconds: safeRetry,
    },
    {
      status: 429,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": String(safeRetry),
      },
    }
  );
}
