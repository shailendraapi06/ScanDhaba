import "server-only";

import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z
    .string({ error: "Missing NEXT_PUBLIC_SUPABASE_URL" })
    .trim()
    .min(1, "Missing NEXT_PUBLIC_SUPABASE_URL")
    .url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL"),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z
    .string({ error: "Missing NEXT_PUBLIC_SUPABASE_ANON_KEY" })
    .trim()
    .min(1, "Missing NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  NEXT_PUBLIC_APP_URL: z
    .string({ error: "Missing NEXT_PUBLIC_APP_URL" })
    .trim()
    .min(1, "Missing NEXT_PUBLIC_APP_URL")
    .url("NEXT_PUBLIC_APP_URL must be a valid URL"),
});

const serverOnlyEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z
    .string({ error: "Missing SUPABASE_SERVICE_ROLE_KEY" })
    .trim()
    .min(1, "Missing SUPABASE_SERVICE_ROLE_KEY"),
  RATE_LIMIT_SALT: z
    .string({ error: "Missing RATE_LIMIT_SALT" })
    .trim()
    .min(16, "RATE_LIMIT_SALT must be at least 16 characters"),
});

export interface PublicEnv {
  NEXT_PUBLIC_SUPABASE_URL: string;
  NEXT_PUBLIC_SUPABASE_ANON_KEY: string;
  NEXT_PUBLIC_APP_URL: string;
}

export interface ServerEnv extends PublicEnv {
  SUPABASE_SERVICE_ROLE_KEY: string;
  RATE_LIMIT_SALT: string;
}

let warnedLocalProdAppUrl = false;

function formatIssues(issues: z.ZodIssue[]): string {
  const names = Array.from(
    new Set(
      issues.map((issue) =>
        issue.message ? issue.message : `Invalid ${String(issue.path[0] ?? "env")}`
      )
    )
  );
  return `Environment configuration error: ${names.join("; ")}`;
}

function validateProductionAppUrl(appUrl: string): void {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) return;

  const lower = appUrl.toLowerCase();
  const invalidForProd =
    !lower.startsWith("https://") ||
    lower.includes("localhost") ||
    lower.includes("127.0.0.1");

  if (!invalidForProd) return;

  const msg =
    "Environment configuration error: In production, NEXT_PUBLIC_APP_URL must start with https:// and must not contain localhost.";

  // Enforce hard failure on real Vercel production deployments; warn on local
  // `next build` / `next start` so local smoke tests using localhost still run.
  if (process.env.VERCEL_ENV === "production") {
    throw new Error(msg);
  }
  if (!warnedLocalProdAppUrl) {
    warnedLocalProdAppUrl = true;
    console.warn(msg);
  }
}

/**
 * Validates and returns public environment variables (safe to call on the server).
 * Never prints variable values in errors.
 */
export function getPublicEnv(): PublicEnv {
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  });

  if (!parsed.success) {
    throw new Error(formatIssues(parsed.error.issues));
  }

  validateProductionAppUrl(parsed.data.NEXT_PUBLIC_APP_URL);
  return parsed.data;
}

/**
 * Validates and returns Supabase URL + service-role key (server-only).
 */
export function getServiceRoleEnv(): {
  NEXT_PUBLIC_SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
} {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  const schema = z.object({
    NEXT_PUBLIC_SUPABASE_URL: z
      .string({ error: "Missing NEXT_PUBLIC_SUPABASE_URL" })
      .min(1, "Missing NEXT_PUBLIC_SUPABASE_URL")
      .url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL"),
    SUPABASE_SERVICE_ROLE_KEY: z
      .string({ error: "Missing SUPABASE_SERVICE_ROLE_KEY" })
      .min(1, "Missing SUPABASE_SERVICE_ROLE_KEY"),
  });

  const parsed = schema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: url,
    SUPABASE_SERVICE_ROLE_KEY: key,
  });

  if (!parsed.success) {
    throw new Error(formatIssues(parsed.error.issues));
  }

  return parsed.data;
}

/**
 * Validates and returns RATE_LIMIT_SALT (min 16 chars, server-only).
 */
export function getRateLimitSalt(): string {
  const parsed = z
    .string({ error: "Missing RATE_LIMIT_SALT" })
    .trim()
    .min(16, "RATE_LIMIT_SALT must be at least 16 characters")
    .safeParse(process.env.RATE_LIMIT_SALT);

  if (!parsed.success) {
    throw new Error(formatIssues(parsed.error.issues));
  }

  return parsed.data;
}

/**
 * Returns DEFAULT_RESTAURANT_SLUG (server-only, no NEXT_PUBLIC_ prefix).
 * Required in production; in development a missing value returns null so the
 * website renders the "not set up yet" screen.
 */
export function getDefaultRestaurantSlug(): string | null {
  const raw = process.env.DEFAULT_RESTAURANT_SLUG?.trim() ?? "";

  if (!raw) {
    if (process.env.VERCEL_ENV === "production") {
      throw new Error(
        "Environment configuration error: Missing DEFAULT_RESTAURANT_SLUG"
      );
    }
    return null;
  }

  return raw;
}

/**
 * Full server environment check (all required public + server-only vars).
 */
export function getServerEnv(): ServerEnv {
  const pub = getPublicEnv();
  const srv = serverOnlyEnvSchema.safeParse({
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    RATE_LIMIT_SALT: process.env.RATE_LIMIT_SALT,
  });

  if (!srv.success) {
    throw new Error(formatIssues(srv.error.issues));
  }

  return {
    ...pub,
    ...srv.data,
  };
}
