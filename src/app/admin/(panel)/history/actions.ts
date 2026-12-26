"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  EXPORT_MAX_BILLS,
  parseBillsExportParams,
} from "@/lib/export/exportParams";
import {
  getHistoryErrorMessage,
  parseHistoryErrorCode,
} from "@/lib/validation/history";

export interface PrecheckExportInput {
  from: string;
  to: string;
  status?: string;
  payment?: string;
  method?: string;
  table?: string;
}

export type PrecheckExportResult =
  | {
      ok: true;
      billsCount: number;
      maxBills: number;
    }
  | {
      ok: false;
      status: 400 | 401 | 403 | 413 | 500;
      code: string;
      message: string;
    };

/**
 * Checks bill count for a CSV export before triggering the download.
 * Uses only the session-bound Supabase client and derives restaurant_id
 * from the signed-in admin's membership (never from client input).
 */
export async function precheckExport(
  input: PrecheckExportInput
): Promise<PrecheckExportResult> {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Your session expired. Please sign in again.",
    };
  }

  const { data: memberships, error: membershipError } = await supabase
    .from("restaurant_members")
    .select("restaurant_id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1);

  if (membershipError) {
    console.error(
      "Export precheck membership lookup failed:",
      membershipError.code ?? "unknown"
    );
    return {
      ok: false,
      status: 500,
      code: "EXPORT_FAILED",
      message: "Could not check export size right now. Please try again.",
    };
  }

  const restaurantId = memberships?.[0]?.restaurant_id;
  if (typeof restaurantId !== "string" || restaurantId.length === 0) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "You do not have permission to export reports for this restaurant.",
    };
  }

  const parsed = parseBillsExportParams({
    from: input.from,
    to: input.to,
    status: input.status,
    payment: input.payment,
    method: input.method,
    table: input.table,
  });

  if (!parsed.ok) {
    return {
      ok: false,
      status: 400,
      code: parsed.code,
      message: parsed.message,
    };
  }

  const { from, to, status, payment, method, tableId } = parsed.data;

  const totalsRes = await supabase.rpc("admin_history_bills_totals", {
    p_restaurant_id: restaurantId,
    p_from: from,
    p_to: to,
    p_status: status,
    p_payment: payment,
    p_method: method,
    p_table_id: tableId,
  });

  if (totalsRes.error) {
    console.error(
      "Export precheck totals failed:",
      totalsRes.error.code ?? "unknown"
    );
    const code = parseHistoryErrorCode(totalsRes.error.message);
    return {
      ok: false,
      status: code === "FORBIDDEN" ? 403 : code === "UNKNOWN" ? 500 : 400,
      code,
      message: getHistoryErrorMessage(code),
    };
  }

  const rawTotal = Array.isArray(totalsRes.data)
    ? (totalsRes.data[0] as Record<string, unknown> | undefined)
    : undefined;
  const rawCount = rawTotal?.bills_count;
  const parsedCount =
    typeof rawCount === "bigint"
      ? rawCount
      : typeof rawCount === "number" && Number.isFinite(rawCount)
        ? BigInt(Math.trunc(rawCount))
        : typeof rawCount === "string" && /^\d+$/.test(rawCount.trim())
          ? BigInt(rawCount.trim())
          : BigInt(0);

  if (parsedCount > BigInt(EXPORT_MAX_BILLS)) {
    return {
      ok: false,
      status: 413,
      code: "TOO_MANY_BILLS",
      message: "Too many bills. Please choose a shorter date range.",
    };
  }

  return {
    ok: true,
    billsCount: Number(parsedCount),
    maxBills: EXPORT_MAX_BILLS,
  };
}
