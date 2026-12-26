import "server-only";

import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseHistoryErrorCode } from "@/lib/validation/history";

export {
  BILLS_CSV_HEADERS,
  DAILY_CSV_HEADERS,
  EXPORT_MAX_BILLS,
  EXPORT_MAX_DAYS,
  EXPORT_MAX_PAGES,
  EXPORT_PAGE_SIZE,
  buildBillsExportFilename,
  buildDailyExportFilename,
  parseBillsExportParams,
  parseDailyExportParams,
  validateExportDateRange,
} from "@/lib/export/exportParams";

type SupabaseServerClient = Awaited<
  ReturnType<typeof createSupabaseServerClient>
>;

export type ExportAuthResult =
  | {
      ok: true;
      supabase: SupabaseServerClient;
      userId: string;
      restaurantId: string;
    }
  | {
      ok: false;
      response: NextResponse;
    };

/**
 * Authenticates an admin CSV export route handler using the session-bound
 * Supabase client only (never service-role). Always returns JSON 401/403
 * instead of redirecting, and always derives restaurant_id from membership.
 */
export async function authenticateExportRequest(): Promise<ExportAuthResult> {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      ok: false,
      response: jsonError(
        401,
        "UNAUTHORIZED",
        "Please sign in to export reports."
      ),
    };
  }

  const { data: memberships, error: membershipError } = await supabase
    .from("restaurant_members")
    .select("restaurant_id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1);

  if (membershipError) {
    console.error("Export membership lookup failed:", membershipError.code ?? "unknown");
    return {
      ok: false,
      response: jsonError(
        500,
        "EXPORT_FAILED",
        "Could not verify restaurant access right now. Please try again."
      ),
    };
  }

  const restaurantId = memberships?.[0]?.restaurant_id;
  if (typeof restaurantId !== "string" || restaurantId.length === 0) {
    return {
      ok: false,
      response: jsonError(
        403,
        "FORBIDDEN",
        "You do not have permission to export reports for this restaurant."
      ),
    };
  }

  return {
    ok: true,
    supabase,
    userId: user.id,
    restaurantId,
  };
}

/**
 * Standard no-store JSON error response for export endpoints.
 */
export function jsonError(
  status: number,
  error: string,
  message: string
): NextResponse {
  return NextResponse.json(
    { error, message },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    }
  );
}

/**
 * Standard download headers for UTF-8 CSV exports.
 */
export function csvResponseHeaders(filename: string): HeadersInit {
  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  return {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${safeFilename}"`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
}

/**
 * Maps database RPC error messages to safe HTTP statuses and plain messages.
 * Never leaks SQL text, stack traces, or internal details.
 */
export function mapExportRpcError(rawMessage?: string | null): NextResponse {
  const code = parseHistoryErrorCode(rawMessage);
  switch (code) {
    case "FORBIDDEN":
      return jsonError(
        403,
        "FORBIDDEN",
        "You do not have permission to export reports for this restaurant."
      );
    case "INVALID_RANGE":
      return jsonError(
        400,
        "INVALID_RANGE",
        "The start date must be on or before the end date."
      );
    case "RANGE_TOO_LARGE":
      return jsonError(
        400,
        "RANGE_TOO_LARGE",
        "Please pick a date range of 366 days or less."
      );
    case "INVALID_FILTER":
      return jsonError(
        400,
        "INVALID_FILTER",
        "One or more selected filters are not valid."
      );
    default:
      return jsonError(
        500,
        "EXPORT_FAILED",
        "Could not generate the export right now. Please try again."
      );
  }
}

/**
 * Safely parses a Postgres bigint count (which PostgREST may return as number or string).
 */
export function parseBigIntCount(value: unknown): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number" && Number.isFinite(value)) {
    return BigInt(Math.trunc(value));
  }
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    return BigInt(value.trim());
  }
  return BigInt(0);
}
