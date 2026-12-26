"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Download,
  FileText,
  RefreshCw,
} from "lucide-react";
import {
  buildHistoryHref,
  HISTORY_PAGE_SIZE,
} from "@/lib/validation/history";
import { cn } from "@/lib/utils";
import { FilterBar } from "@/components/admin/history/FilterBar";
import { BillsTable } from "@/components/admin/history/BillsTable";
import { BillCard } from "@/components/admin/history/BillCard";
import { TotalsCard } from "@/components/admin/history/TotalsCard";
import { OrdersTable } from "@/components/admin/history/OrdersTable";
import { Pagination } from "@/components/admin/history/Pagination";
import { BillDrawer } from "@/components/admin/history/BillDrawer";
import type {
  HistoryBillsRow,
  HistoryBillsTotals,
  HistoryOrdersRow,
  HistoryOrdersTotals,
  HistoryQueryState,
  HistoryTab,
  HistoryTableOption,
} from "@/types/history";

interface HistoryPageProps {
  query: HistoryQueryState;
  businessToday: string;
  tables: HistoryTableOption[];
  billsRows: HistoryBillsRow[];
  billsTotals: HistoryBillsTotals | null;
  ordersRows: HistoryOrdersRow[];
  ordersTotals: HistoryOrdersTotals | null;
  errorMessage: string | null;
}

export function HistoryPage({
  query,
  businessToday,
  tables,
  billsRows,
  billsTotals,
  ordersRows,
  ordersTotals,
  errorMessage,
}: HistoryPageProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null
  );

  function navigate(nextHref: string) {
    startTransition(() => {
      router.push(nextHref);
    });
  }

  function handleTabChange(nextTab: HistoryTab) {
    if (nextTab === query.tab) return;
    navigate(
      buildHistoryHref({
        tab: nextTab,
        from: query.from,
        to: query.to,
        status: "all",
        payment: "all",
        method: "all",
        table: query.table,
        page: 1,
      })
    );
  }

  function handleApplyFilters(next: Omit<HistoryQueryState, "page">) {
    navigate(buildHistoryHref({ ...next, page: 1 }));
  }

  function handleClearFilters() {
    navigate(
      buildHistoryHref({
        tab: query.tab,
        from: businessToday,
        to: businessToday,
        status: "all",
        payment: "all",
        method: "all",
        table: "",
        page: 1,
      })
    );
  }

  function handlePageChange(nextPage: number) {
    navigate(buildHistoryHref({ ...query, page: nextPage }));
  }

  function handleRefresh() {
    startTransition(() => {
      router.refresh();
    });
  }

  const isBills = query.tab === "bills";

  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-headline-lg font-bold text-on-surface">
            History
          </h1>
          <p className="text-body-sm text-on-surface-variant lg:text-body-md">
            Past bills, orders, and payment totals by business day.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isPending}
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md border border-outline-admin bg-surface-card px-4 text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
          >
            <RefreshCw
              className={cn("h-4 w-4 shrink-0", isPending && "animate-spin")}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            disabled
            aria-disabled="true"
            className="inline-flex min-h-[48px] cursor-not-allowed items-center justify-center gap-2 rounded-md border border-outline-variant bg-surface-container px-4 text-label-md font-semibold text-on-surface-variant opacity-80"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Export (coming in M16)</span>
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="History view"
        className="inline-flex w-full rounded-md bg-surface-container p-1 sm:w-fit"
      >
        {(["bills", "orders"] as const).map((tabId) => {
          const active = query.tab === tabId;
          return (
            <button
              key={tabId}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleTabChange(tabId)}
              className={cn(
                "min-h-[44px] flex-1 cursor-pointer rounded-sm px-6 text-label-md font-semibold transition-colors sm:flex-initial",
                active
                  ? "bg-surface-card text-on-surface shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              )}
            >
              {tabId === "bills" ? "Bills" : "Orders"}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <FilterBar
        query={query}
        businessToday={businessToday}
        tables={tables}
        onApply={handleApplyFilters}
        onClear={handleClearFilters}
      />

      {/* Content states */}
      <div className={cn("flex flex-col gap-4", isPending && "opacity-70")}>
        {errorMessage ? (
          <section className="flex flex-col items-center justify-center gap-3 rounded-lg border border-error/30 bg-surface-card p-8 text-center">
            <AlertCircle className="h-8 w-8 text-error" aria-hidden="true" />
            <p className="text-body-md font-medium text-on-surface">
              {errorMessage}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={handleRefresh}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-md bg-charcoal px-5 text-label-md font-semibold text-on-charcoal hover:opacity-90"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card px-5 text-label-md font-semibold text-on-surface hover:bg-surface-container"
              >
                Clear filters
              </button>
            </div>
          </section>
        ) : isBills ? (
          billsRows.length === 0 ? (
            <section className="flex flex-col items-center justify-center gap-3 rounded-lg border border-outline-variant bg-surface-card p-10 text-center">
              <FileText
                className="h-10 w-10 text-on-surface-variant"
                aria-hidden="true"
              />
              <h2 className="text-title-lg font-semibold text-on-surface">
                No bills for these filters
              </h2>
              <p className="max-w-sm text-body-sm text-on-surface-variant">
                Try another date range or clear your filters to see more bills.
              </p>
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card px-5 text-label-md font-semibold text-on-surface hover:bg-surface-container"
              >
                Clear filters
              </button>
            </section>
          ) : (
            <>
              {billsTotals ? (
                <BillsTable
                  rows={billsRows}
                  totals={billsTotals}
                  onSelectSession={(id) => setSelectedSessionId(id)}
                />
              ) : null}

              <div className="flex flex-col gap-2.5 lg:hidden">
                {billsRows.map((row) => (
                  <BillCard
                    key={row.session_id}
                    row={row}
                    onSelect={(id) => setSelectedSessionId(id)}
                  />
                ))}
              </div>

              {billsTotals ? (
                <div className="lg:hidden">
                  <TotalsCard totals={billsTotals} />
                </div>
              ) : null}

              {billsTotals ? (
                <Pagination
                  page={query.page}
                  totalItems={billsTotals.bills_count}
                  pageSize={HISTORY_PAGE_SIZE}
                  onPageChange={handlePageChange}
                />
              ) : null}
            </>
          )
        ) : ordersRows.length === 0 ? (
          <section className="flex flex-col items-center justify-center gap-3 rounded-lg border border-outline-variant bg-surface-card p-10 text-center">
            <FileText
              className="h-10 w-10 text-on-surface-variant"
              aria-hidden="true"
            />
            <h2 className="text-title-lg font-semibold text-on-surface">
              No orders for these filters
            </h2>
            <p className="max-w-sm text-body-sm text-on-surface-variant">
              Try another date range or clear your filters to see more orders.
            </p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card px-5 text-label-md font-semibold text-on-surface hover:bg-surface-container"
            >
              Clear filters
            </button>
          </section>
        ) : (
          <>
            {ordersTotals ? (
              <OrdersTable
                rows={ordersRows}
                totals={ordersTotals}
                onSelectSession={(id) => setSelectedSessionId(id)}
              />
            ) : null}

            {ordersTotals ? (
              <Pagination
                page={query.page}
                totalItems={ordersTotals.matching_count}
                pageSize={HISTORY_PAGE_SIZE}
                onPageChange={handlePageChange}
              />
            ) : null}
          </>
        )}
      </div>

      {/* Bill Detail Drawer */}
      <BillDrawer
        sessionId={selectedSessionId}
        onClose={() => setSelectedSessionId(null)}
      />
    </div>
  );
}
