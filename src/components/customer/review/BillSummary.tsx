"use client";

import { formatPaise } from "@/lib/money";
import type { ComputePricingResult } from "@/lib/pricing";

interface BillSummaryProps {
  pricing: ComputePricingResult;
  taxEnabled: boolean;
  taxPercent: number | string;
  serviceChargePercent: number | string;
  hasOpenSession: boolean;
}

function formatPercent(raw: number | string): string {
  const num = Number(raw);
  if (!Number.isFinite(num)) return "0";
  return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(2)));
}

export function BillSummary({
  pricing,
  taxEnabled,
  taxPercent,
  serviceChargePercent,
  hasOpenSession,
}: BillSummaryProps) {
  const showTaxLine = taxEnabled && Number(taxPercent) > 0;
  const taxLabel = pricing.taxIsIncluded
    ? `Includes tax (${formatPercent(taxPercent)}%)`
    : `Tax (${formatPercent(taxPercent)}%)`;

  return (
    <div className="flex flex-col gap-2">
      <section
        aria-label="Bill summary"
        className="flex flex-col gap-3 rounded-lg bg-surface-card p-4 shadow-[0_2px_10px_rgba(31,41,55,0.06)]"
      >
        <h2 className="font-headline text-title-md text-on-surface">
          Bill Summary
        </h2>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-body-md text-on-surface-variant">
              Subtotal
            </span>
            <span className="text-body-md tabular-nums text-on-surface">
              {formatPaise(pricing.subtotalPaise)}
            </span>
          </div>

          {pricing.servicePaise > 0 ? (
            <div className="flex items-center justify-between">
              <span className="text-body-md text-on-surface-variant">
                Service charge ({formatPercent(serviceChargePercent)}%)
              </span>
              <span className="text-body-md tabular-nums text-on-surface">
                {formatPaise(pricing.servicePaise)}
              </span>
            </div>
          ) : null}

          {showTaxLine ? (
            <div className="flex items-center justify-between">
              <span className="text-body-md text-on-surface-variant">
                {taxLabel}
              </span>
              <span className="text-body-md tabular-nums text-on-surface">
                {formatPaise(pricing.taxPaise)}
              </span>
            </div>
          ) : null}

          <div className="flex items-center justify-between border-t border-outline-subtle pt-2.5">
            <span className="font-headline text-title-md text-on-surface">
              Total
            </span>
            <span className="font-headline text-headline-md tabular-nums text-on-surface">
              {formatPaise(pricing.totalPaise)}
            </span>
          </div>
        </div>
      </section>

      <p className="px-1 text-center text-xs text-on-surface-variant">
        Final bill is confirmed when you place the order.
      </p>

      {hasOpenSession ? (
        <p className="rounded-md bg-primary-container/70 px-3 py-2 text-center text-label-md font-semibold text-on-primary-container">
          This will be added to your table&apos;s bill
        </p>
      ) : null}
    </div>
  );
}
