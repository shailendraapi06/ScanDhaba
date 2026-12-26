import { Suspense } from "react";
import { getAdminContext } from "@/lib/admin/getAdminContext";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getBusinessDate } from "@/lib/timezone";
import {
  getHistoryErrorMessage,
  HISTORY_PAGE_SIZE,
  parseHistoryErrorCode,
  parseHistorySearchParams,
} from "@/lib/validation/history";
import { HistoryPage } from "@/components/admin/history/HistoryPage";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  HistoryBillsRow,
  HistoryBillsTotals,
  HistoryOrdersRow,
  HistoryOrdersTotals,
  HistoryTableOption,
} from "@/types/history";

type RawSearchParams = Record<string, string | string[] | undefined>;

async function HistoryContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<RawSearchParams>;
}) {
  const [context, rawSearchParams] = await Promise.all([
    getAdminContext(),
    searchParamsPromise,
  ]);

  if (!context.restaurant) {
    return null;
  }

  const restaurantId = context.restaurant.id;
  const supabase = await createSupabaseServerClient();

  const [profileRes, tablesRes] = await Promise.all([
    supabase
      .from("restaurant_profile")
      .select("business_day_start")
      .eq("restaurant_id", restaurantId)
      .maybeSingle(),
    supabase
      .from("restaurant_tables")
      .select("id, label")
      .eq("restaurant_id", restaurantId)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("label", { ascending: true }),
  ]);

  const businessDayStart =
    (profileRes.data?.business_day_start as string | null) ?? "00:00";
  const businessToday = getBusinessDate(new Date(), businessDayStart);
  const tables: HistoryTableOption[] = (tablesRes.data ?? []).map((t) => ({
    id: t.id as string,
    label: t.label as string,
  }));

  const query = parseHistorySearchParams(rawSearchParams, businessToday);
  const offset = (query.page - 1) * HISTORY_PAGE_SIZE;
  const tableId = query.table || null;

  let billsRows: HistoryBillsRow[] = [];
  let billsTotals: HistoryBillsTotals | null = null;
  let ordersRows: HistoryOrdersRow[] = [];
  let ordersTotals: HistoryOrdersTotals | null = null;
  let errorMessage: string | null = null;

  if (query.tab === "bills") {
    const [listRes, totalsRes] = await Promise.all([
      supabase.rpc("admin_history_bills", {
        p_restaurant_id: restaurantId,
        p_from: query.from,
        p_to: query.to,
        p_status: query.status,
        p_payment: query.payment,
        p_method: query.method,
        p_table_id: tableId,
        p_limit: HISTORY_PAGE_SIZE,
        p_offset: offset,
        p_include_items: false,
        p_sort: "desc",
      }),
      supabase.rpc("admin_history_bills_totals", {
        p_restaurant_id: restaurantId,
        p_from: query.from,
        p_to: query.to,
        p_status: query.status,
        p_payment: query.payment,
        p_method: query.method,
        p_table_id: tableId,
      }),
    ]);

    if (listRes.error || totalsRes.error) {
      const code = parseHistoryErrorCode(
        listRes.error?.message ?? totalsRes.error?.message
      );
      errorMessage = getHistoryErrorMessage(code);
    } else {
      billsRows = ((listRes.data ?? []) as Array<Record<string, unknown>>).map(
        (r) => ({
          session_id: String(r.session_id),
          bill_label: String(r.bill_label),
          business_date: String(r.business_date),
          opened_at: String(r.opened_at),
          closed_at: r.closed_at ? String(r.closed_at) : null,
          status: r.status === "open" ? "open" : "closed",
          table_label: String(r.table_label),
          orders_count: Number(r.orders_count ?? 0),
          order_numbers: Array.isArray(r.order_numbers)
            ? r.order_numbers.map((n) => Number(n))
            : [],
          items_count: Number(r.items_count ?? 0),
          items_summary:
            typeof r.items_summary === "string" ? r.items_summary : null,
          subtotal_paise: Number(r.subtotal_paise ?? 0),
          service_paise: Number(r.service_paise ?? 0),
          tax_paise: Number(r.tax_paise ?? 0),
          bill_paise: Number(r.bill_paise ?? 0),
          paid_paise: Number(r.paid_paise ?? 0),
          cash_paise: Number(r.cash_paise ?? 0),
          upi_paise: Number(r.upi_paise ?? 0),
          balance_paise: Number(r.balance_paise ?? 0),
          payment_status: r.payment_status as HistoryBillsRow["payment_status"],
        })
      );

      const rawTot = Array.isArray(totalsRes.data)
        ? (totalsRes.data[0] as Record<string, unknown> | undefined)
        : undefined;
      billsTotals = {
        bills_count: Number(rawTot?.bills_count ?? 0),
        bills_total_paise: Number(rawTot?.bills_total_paise ?? 0),
        paid_total_paise: Number(rawTot?.paid_total_paise ?? 0),
        cash_total_paise: Number(rawTot?.cash_total_paise ?? 0),
        upi_total_paise: Number(rawTot?.upi_total_paise ?? 0),
        unpaid_total_paise: Number(rawTot?.unpaid_total_paise ?? 0),
      };
    }
  } else {
    const [listRes, totalsRes] = await Promise.all([
      supabase.rpc("admin_history_orders", {
        p_restaurant_id: restaurantId,
        p_from: query.from,
        p_to: query.to,
        p_status: query.status,
        p_table_id: tableId,
        p_limit: HISTORY_PAGE_SIZE,
        p_offset: offset,
      }),
      supabase.rpc("admin_history_orders_totals", {
        p_restaurant_id: restaurantId,
        p_from: query.from,
        p_to: query.to,
        p_status: query.status,
        p_table_id: tableId,
      }),
    ]);

    if (listRes.error || totalsRes.error) {
      const code = parseHistoryErrorCode(
        listRes.error?.message ?? totalsRes.error?.message
      );
      errorMessage = getHistoryErrorMessage(code);
    } else {
      ordersRows = ((listRes.data ?? []) as Array<Record<string, unknown>>).map(
        (r) => ({
          order_id: String(r.order_id),
          order_no: Number(r.order_no ?? 0),
          bill_label: String(r.bill_label),
          session_id: String(r.session_id),
          table_label: String(r.table_label),
          created_at: String(r.created_at),
          status: r.status as HistoryOrdersRow["status"],
          items_summary: String(r.items_summary ?? ""),
          total_paise: Number(r.total_paise ?? 0),
        })
      );

      const rawTot = Array.isArray(totalsRes.data)
        ? (totalsRes.data[0] as Record<string, unknown> | undefined)
        : undefined;
      ordersTotals = {
        matching_count: Number(rawTot?.matching_count ?? 0),
        counted_count: Number(rawTot?.counted_count ?? 0),
        counted_total_paise: Number(rawTot?.counted_total_paise ?? 0),
      };
    }
  }

  return (
    <HistoryPage
      query={query}
      businessToday={businessToday}
      tables={tables}
      billsRows={billsRows}
      billsTotals={billsTotals}
      ordersRows={ordersRows}
      ordersTotals={ordersTotals}
      errorMessage={errorMessage}
    />
  );
}

function HistorySkeleton() {
  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-5 w-72 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-12 w-28 rounded-md" />
          <Skeleton className="h-12 w-48 rounded-md" />
        </div>
      </div>

      <Skeleton className="h-12 w-56 rounded-md" />
      <Skeleton className="h-28 w-full rounded-lg" />
      <Skeleton className="h-80 w-full rounded-lg" />
    </div>
  );
}

export default function AdminHistoryPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  return (
    <Suspense fallback={<HistorySkeleton />}>
      <HistoryContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
