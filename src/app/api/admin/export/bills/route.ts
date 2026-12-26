import { NextRequest } from "next/server";
import {
  CSV_BOM,
  csvInt,
  csvMoney,
  csvRow,
  csvText,
  formatPaymentStatusLabel,
  formatSessionStatusLabel,
} from "@/lib/csv";
import {
  BILLS_CSV_HEADERS,
  EXPORT_MAX_BILLS,
  EXPORT_MAX_PAGES,
  EXPORT_PAGE_SIZE,
  authenticateExportRequest,
  buildBillsExportFilename,
  csvResponseHeaders,
  jsonError,
  mapExportRpcError,
  parseBigIntCount,
  parseBillsExportParams,
} from "@/lib/export/exportGuard";
import { formatIstDateTime } from "@/lib/timezone";

type BillExportRow = Record<string, unknown>;

function formatBillCsvLine(row: BillExportRow): string {
  const orderNumbers = Array.isArray(row.order_numbers)
    ? row.order_numbers.map((n) => String(n)).join(", ")
    : "";

  return csvRow([
    csvText(row.bill_label),
    csvText(row.business_date),
    csvText(formatIstDateTime(row.opened_at as string | null)),
    csvText(formatIstDateTime(row.closed_at as string | null)),
    csvText(row.table_label),
    csvText(formatSessionStatusLabel(String(row.status ?? ""))),
    csvInt(row.orders_count as number | string | null),
    csvText(orderNumbers),
    csvText(row.items_summary ?? ""),
    csvMoney(row.subtotal_paise as number | string | null),
    csvMoney(row.service_paise as number | string | null),
    csvMoney(row.tax_paise as number | string | null),
    csvMoney(row.bill_paise as number | string | null),
    csvMoney(row.cash_paise as number | string | null),
    csvMoney(row.upi_paise as number | string | null),
    csvMoney(row.balance_paise as number | string | null),
    csvText(formatPaymentStatusLabel(String(row.payment_status ?? ""))),
  ]);
}

export async function GET(request: NextRequest) {
  const auth = await authenticateExportRequest();
  if (!auth.ok) {
    return auth.response;
  }

  const sp = request.nextUrl.searchParams;
  const parsed = parseBillsExportParams({
    from: sp.get("from"),
    to: sp.get("to"),
    status: sp.get("status"),
    payment: sp.get("payment"),
    method: sp.get("method"),
    table: sp.get("table"),
  });

  if (!parsed.ok) {
    return jsonError(400, parsed.code, parsed.message);
  }

  const { from, to, status, payment, method, tableId } = parsed.data;
  const { supabase, restaurantId } = auth;

  // 1. Check total bill count before streaming so oversized exports fail with HTTP 413.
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
    console.error("Bills CSV export totals check failed:", totalsRes.error.code ?? "unknown");
    return mapExportRpcError(totalsRes.error.message);
  }

  const rawTotal = Array.isArray(totalsRes.data)
    ? (totalsRes.data[0] as Record<string, unknown> | undefined)
    : undefined;
  const totalCount = parseBigIntCount(rawTotal?.bills_count);

  if (totalCount > BigInt(EXPORT_MAX_BILLS)) {
    return jsonError(
      413,
      "TOO_MANY_BILLS",
      "Too many bills. Please choose a shorter date range."
    );
  }

  // 2. Fetch the first page BEFORE opening the stream so DB errors return proper HTTP status.
  const firstPageRes = await supabase.rpc("admin_history_bills", {
    p_restaurant_id: restaurantId,
    p_from: from,
    p_to: to,
    p_status: status,
    p_payment: payment,
    p_method: method,
    p_table_id: tableId,
    p_limit: EXPORT_PAGE_SIZE,
    p_offset: 0,
    p_include_items: true,
    p_sort: "asc",
  });

  if (firstPageRes.error) {
    console.error("Bills CSV export first page failed:", firstPageRes.error.code ?? "unknown");
    return mapExportRpcError(firstPageRes.error.message);
  }

  const firstRows = (firstPageRes.data ?? []) as BillExportRow[];
  const encoder = new TextEncoder();
  let cancelled = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        controller.enqueue(
          encoder.encode(CSV_BOM + csvRow(BILLS_CSV_HEADERS))
        );

        let pageRows = firstRows;
        let pagesRead = 1;

        while (pageRows.length > 0 && pagesRead <= EXPORT_MAX_PAGES) {
          if (cancelled || request.signal.aborted) {
            return;
          }

          let chunk = "";
          for (const row of pageRows) {
            chunk += formatBillCsvLine(row);
          }
          controller.enqueue(encoder.encode(chunk));

          if (pageRows.length < EXPORT_PAGE_SIZE) {
            break;
          }

          if (pagesRead >= EXPORT_MAX_PAGES) {
            break;
          }

          if (cancelled || request.signal.aborted) {
            return;
          }

          const nextOffset = pagesRead * EXPORT_PAGE_SIZE;
          const nextPageRes = await supabase.rpc("admin_history_bills", {
            p_restaurant_id: restaurantId,
            p_from: from,
            p_to: to,
            p_status: status,
            p_payment: payment,
            p_method: method,
            p_table_id: tableId,
            p_limit: EXPORT_PAGE_SIZE,
            p_offset: nextOffset,
            p_include_items: true,
            p_sort: "asc",
          });

          if (nextPageRes.error) {
            console.error("Bills CSV export stream interrupted:", nextPageRes.error.code ?? "unknown");
            controller.error(new Error("Export stream failed"));
            return;
          }

          pageRows = (nextPageRes.data ?? []) as BillExportRow[];
          pagesRead += 1;
        }

        if (!cancelled && !request.signal.aborted) {
          controller.close();
        }
      } catch {
        console.error("Bills CSV export stream error");
        if (!cancelled) {
          controller.error(new Error("Export stream failed"));
        }
      }
    },
    cancel() {
      cancelled = true;
    },
  });

  const filename = buildBillsExportFilename(from, to);
  return new Response(stream, {
    status: 200,
    headers: csvResponseHeaders(filename),
  });
}
