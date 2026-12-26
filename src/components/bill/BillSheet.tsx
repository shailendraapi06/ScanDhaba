"use client";

import { useMemo, useState } from "react";
import { formatPaise } from "@/lib/money";
import { buildBillView } from "@/lib/bill/format";
import { cn } from "@/lib/utils";
import type { BillData, BillSize } from "@/types/bill";

const BILL_WIDTH_PX: Record<BillSize, number> = {
  thermal80: 302,
  thermal58: 219,
  a4: 794,
};

interface BillSheetProps {
  bill: BillData;
  size: BillSize;
  id?: string;
  className?: string;
}

/**
 * Purely presentational receipt component shared by Admin and Customer bill views.
 * Never prints item notes and never renders the phrase "Tax Invoice".
 */
export function BillSheet({ bill, size, id, className }: BillSheetProps) {
  const view = useMemo(() => buildBillView(bill), [bill]);
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);

  const widthPx = BILL_WIDTH_PX[size];
  const isCompact = size === "thermal58";
  const isA4 = size === "a4";
  const showLogo =
    Boolean(view.restaurant.logoUrl) && failedLogoUrl !== view.restaurant.logoUrl;

  return (
    <article
      id={id}
      style={{
        width: `${widthPx}px`,
        fontFamily:
          'var(--font-inter), "Inter", "Noto Sans Devanagari", "Kohinoor Devanagari", ui-sans-serif, system-ui, sans-serif',
      }}
      className={cn(
        "box-border bg-white text-[#111827] antialiased",
        isA4
          ? "px-12 py-10 text-[13px] leading-[1.45]"
          : isCompact
            ? "px-3 py-4 text-[10.5px] leading-[1.35]"
            : "px-4 py-5 text-[12px] leading-[1.4]",
        className
      )}
    >
      {/* Centered restaurant header */}
      <header className="flex flex-col items-center text-center">
        {showLogo && view.restaurant.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={view.restaurant.logoUrl}
            alt={`${view.restaurant.name} logo`}
            data-bill-logo="true"
            crossOrigin="anonymous"
            onError={() => setFailedLogoUrl(view.restaurant.logoUrl)}
            className={cn(
              "mb-2 rounded-md object-contain",
              isA4 ? "h-16 w-16" : isCompact ? "h-10 w-10" : "h-12 w-12"
            )}
          />
        ) : null}

        <h2
          className={cn(
            "font-bold tracking-tight text-[#111827] break-words",
            isA4 ? "text-[22px] leading-tight" : isCompact ? "text-[13px]" : "text-[16px]"
          )}
        >
          {view.restaurant.name}
        </h2>

        {view.restaurant.address ? (
          <p className="mt-1 whitespace-pre-line break-words text-[#374151]">
            {view.restaurant.address}
          </p>
        ) : null}

        {view.restaurant.phone ? (
          <p className="mt-0.5 tabular-nums text-[#374151]">
            Ph: {view.restaurant.phone}
          </p>
        ) : null}

        {view.restaurant.gstin ? (
          <p className="mt-0.5 tabular-nums text-[#374151]">
            GSTIN: {view.restaurant.gstin}
          </p>
        ) : null}

        {view.restaurant.fssai ? (
          <p className="mt-0.5 tabular-nums text-[#374151]">
            FSSAI: {view.restaurant.fssai}
          </p>
        ) : null}
      </header>

      <div
        className={cn(
          "border-t border-dashed border-[#6B7280]",
          isA4 ? "my-5" : "my-3"
        )}
      />

      {/* Bill metadata */}
      <section className="flex flex-col gap-1">
        <div className="text-center font-bold uppercase tracking-widest text-[#111827]">
          Bill
        </div>
        <div className="flex items-start justify-between gap-2">
          <span className="text-[#4B5563]">Bill No</span>
          <span className="font-semibold tabular-nums text-right">
            {view.label}
          </span>
        </div>
        <div className="flex items-start justify-between gap-2">
          <span className="text-[#4B5563]">Date</span>
          <span className="tabular-nums text-right">{view.dateTimeLabel}</span>
        </div>
        <div className="flex items-start justify-between gap-2">
          <span className="text-[#4B5563]">Table</span>
          <span className="font-medium text-right break-words">
            {view.tableLabel}
          </span>
        </div>
      </section>

      <div
        className={cn(
          "border-t border-dashed border-[#6B7280]",
          isA4 ? "my-5" : "my-3"
        )}
      />

      {/* Itemized lines */}
      <table className="w-full table-fixed border-collapse">
        <thead>
          <tr className="border-b border-dashed border-[#9CA3AF] text-[#374151]">
            <th className="w-[46%] pb-1.5 text-left font-semibold">Item</th>
            <th className="w-[12%] pb-1.5 text-right font-semibold">Qty</th>
            <th className="w-[20%] pb-1.5 text-right font-semibold">Rate</th>
            <th className="w-[22%] pb-1.5 text-right font-semibold">Amt</th>
          </tr>
        </thead>
        <tbody>
          {view.lines.length === 0 ? (
            <tr>
              <td
                colSpan={4}
                className="py-3 text-center text-[#6B7280] italic"
              >
                No chargeable items
              </td>
            </tr>
          ) : (
            view.lines.map((line, idx) => (
              <tr
                key={`${line.name}-${line.unit_price_paise}-${idx}`}
                className="align-top"
              >
                <td className="break-words py-1 pr-1 text-left text-[#111827]">
                  {line.name}
                </td>
                <td className="py-1 pl-1 text-right tabular-nums text-[#111827]">
                  {line.quantity}
                </td>
                <td className="py-1 pl-1 text-right tabular-nums text-[#374151]">
                  {formatPaise(line.unit_price_paise)}
                </td>
                <td className="py-1 pl-1 text-right font-medium tabular-nums text-[#111827]">
                  {formatPaise(line.amount_paise)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div
        className={cn(
          "border-t border-dashed border-[#6B7280]",
          isA4 ? "my-5" : "my-3"
        )}
      />

      {/* Totals */}
      <section className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#374151]">Subtotal</span>
          <span className="tabular-nums text-right">
            {formatPaise(view.subtotalPaise)}
          </span>
        </div>

        {view.servicePaise > 0 ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#374151]">Service charge</span>
            <span className="tabular-nums text-right">
              {formatPaise(view.servicePaise)}
            </span>
          </div>
        ) : null}

        {view.taxRows.map((row) => (
          <div
            key={row.label}
            className={cn(
              "flex items-center justify-between gap-2",
              row.informational ? "text-[#4B5563]" : "text-[#374151]"
            )}
          >
            <span>{row.label}</span>
            <span className="tabular-nums text-right">
              {formatPaise(row.amount_paise)}
            </span>
          </div>
        ))}

        <div
          className={cn(
            "mt-1.5 flex items-baseline justify-between gap-2 border-t border-dashed border-[#6B7280] pt-2 font-bold text-[#111827]",
            isA4 ? "text-[18px]" : isCompact ? "text-[13px]" : "text-[15px]"
          )}
        >
          <span>Total</span>
          <span className="tabular-nums text-right">
            {formatPaise(view.billPaise)}
          </span>
        </div>
      </section>

      {/* Payment rows & status stamp */}
      {view.paymentRows.length > 0 || view.stamp ? (
        <>
          <div
            className={cn(
              "border-t border-dashed border-[#6B7280]",
              isA4 ? "my-5" : "my-3"
            )}
          />
          <section className="flex flex-col gap-1">
            {view.paymentRows.map((row) => (
              <div
                key={row.label}
                className={cn(
                  "flex items-center justify-between gap-2",
                  row.tone === "due" ? "font-semibold text-[#111827]" : "text-[#374151]"
                )}
              >
                <span>{row.label}</span>
                <span className="tabular-nums text-right">
                  {formatPaise(row.amount_paise)}
                </span>
              </div>
            ))}

            {view.stamp ? (
              <div className="mt-2 flex justify-center">
                <span
                  className={cn(
                    "inline-block border-2 px-3 py-0.5 text-center font-bold uppercase tracking-widest",
                    isA4 ? "text-[13px]" : isCompact ? "text-[10px]" : "text-[11px]",
                    view.stamp === "PAID"
                      ? "border-[#15803D] text-[#15803D]"
                      : view.stamp === "PART PAID"
                        ? "border-[#B45309] text-[#B45309]"
                        : "border-[#374151] text-[#374151]"
                  )}
                >
                  {view.stamp}
                </span>
              </div>
            ) : null}
          </section>
        </>
      ) : null}

      {/* Provisional notice (only for open sessions) */}
      {view.isProvisional ? (
        <p className="mt-3 text-center text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">
          Provisional bill
        </p>
      ) : null}

      {/* Footer note */}
      {view.restaurant.footer ? (
        <>
          <div
            className={cn(
              "border-t border-dashed border-[#6B7280]",
              isA4 ? "my-5" : "my-3"
            )}
          />
          <footer className="whitespace-pre-line break-words text-center text-[#374151]">
            {view.restaurant.footer}
          </footer>
        </>
      ) : null}
    </article>
  );
}
