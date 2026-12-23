import { Suspense } from "react";
import { connection } from "next/server";

type HealthResult = { ok: true } | { ok: false; reason: string };

async function checkSupabaseHealth(): Promise<HealthResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!supabaseUrl) {
    return { ok: false, reason: "NEXT_PUBLIC_SUPABASE_URL is not set" };
  }

  if (!anonKey) {
    return { ok: false, reason: "NEXT_PUBLIC_SUPABASE_ANON_KEY is not set" };
  }

  let healthUrl: string;
  try {
    const parsed = new URL("/auth/v1/health", supabaseUrl);
    healthUrl = parsed.toString();
  } catch {
    return { ok: false, reason: "Invalid Supabase URL format" };
  }

  try {
    const response = await fetch(healthUrl, {
      method: "GET",
      headers: {
        apikey: anonKey,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      return { ok: false, reason: `HTTP ${response.status}` };
    }

    return { ok: true };
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      return { ok: false, reason: "Connection timed out" };
    }
    return { ok: false, reason: "Network error reaching Supabase" };
  }
}

async function HealthStatus() {
  await connection();
  const isDev = process.env.NODE_ENV === "development";
  const authHealth = await checkSupabaseHealth();

  if (!isDev) {
    return (
      <p
        className={
          authHealth.ok
            ? "rounded-md bg-success-container px-4 py-3 text-label-md font-semibold text-on-success-container"
            : "rounded-md bg-error-container px-4 py-3 text-label-md font-semibold text-on-error-container"
        }
      >
        {authHealth.ok ? "OK" : "Not OK"}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {authHealth.ok ? (
        <p className="rounded-md bg-success-container px-4 py-3 text-label-md font-semibold text-on-success-container">
          Connected to Supabase Auth
        </p>
      ) : (
        <p className="rounded-md bg-error-container px-4 py-3 text-label-md font-semibold text-on-error-container">
          Not connected: {authHealth.reason}
        </p>
      )}
    </div>
  );
}

export default function HealthPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-admin px-4">
      <div className="w-full max-w-sm rounded-lg border border-outline-variant bg-surface-card p-6 text-center shadow-sm">
        <h1 className="mb-4 text-headline-md font-bold text-on-surface">
          Health Check
        </h1>
        <Suspense
          fallback={
            <p className="rounded-md bg-surface-container px-4 py-3 text-label-md font-semibold text-on-surface-variant">
              Checking...
            </p>
          }
        >
          <HealthStatus />
        </Suspense>
      </div>
    </main>
  );
}
