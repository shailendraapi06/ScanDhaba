import { NextRequest } from "next/server";
import { CSV_BOM, csvInt, csvMoney, csvRow, csvText } from "@/lib/csv";
import {
  DAILY_CSV_HEADERS,
  authenticateExportRequest,
  buildDailyExportFilename,
  csvResponseHeaders,
  jsonError,
  mapExportRpcError,
  parseDailyExportParams,
} from "@/lib/export/exportGuard";

type DailyExportRow = Record<string, unknown>;

export async function GET(request: NextRequest) {
  const auth = await authenticateExportRequest();
  if (!auth.ok) {
    return auth.response;
  }

  const sp = request.nextUrl.searchParams;
  const parsed = parseDailyExportParams({
    from: sp.get("from"),
    to: sp.get("to"),
  });

  if (!parsed.ok) {
    return jsonError(400, parsed.code, parsed.message);
  }

  const { from, to } = parsed.data;
  const { supabase, restaurantId } = auth;

  const summaryRes = await supabase.rpc("admin_daily_summary", {
    p_restaurant_id: restaurantId,
    p_from: from,
    p_to: to,
  });

  if (summaryRes.error) {
    console.error("Daily CSV export failed:", summaryRes.error.code ?? "unknown");
    return mapExportRpcError(summaryRes.error.message);
  }

  const rows = (summaryRes.data ?? []) as DailyExportRow[];
  let body = CSV_BOM + csvRow(DAILY_CSV_HEADERS);

  for (const row of rows) {
    body += csvRow([
      csvText(row.business_date),
      csvInt(row.bills_count as number | string | null),
      csvInt(row.orders_count as number | string | null),
      csvMoney(row.bills_total_paise as number | string | null),
      csvMoney(row.service_paise as number | string | null),
      csvMoney(row.tax_paise as number | string | null),
      csvMoney(row.cash_paise as number | string | null),
      csvMoney(row.upi_paise as number | string | null),
      csvMoney(row.unpaid_paise as number | string | null),
    ]);
  }

  const filename = buildDailyExportFilename(from, to);
  return new Response(body, {
    status: 200,
    headers: csvResponseHeaders(filename),
  });
}
