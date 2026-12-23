"use client";

import { useState } from "react";
import {
  Check,
  ChevronRight,
  Copy,
  QrCode,
  Smartphone,
  Wallet,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import type { PublicUpiPayload } from "@/types/public";

interface UpiPayPanelProps {
  upi: PublicUpiPayload;
  balancePaise: number;
}

export function UpiPayPanel({ upi, balancePaise }: UpiPayPanelProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(upi.upi_id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: ignore if clipboard access is blocked by browser permissions.
    }
  }

  const amountText = formatPaise(balancePaise);

  return (
    <div className="flex flex-col gap-3 rounded-lg border-2 border-primary bg-surface-card p-4 shadow-[0_2px_10px_rgba(31,41,55,0.06)]">
      <a
        href={upi.link}
        className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-md bg-primary px-4 py-3 text-on-primary shadow-sm transition-opacity hover:opacity-95 active:scale-[0.99]"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-card/90 text-primary-text">
            <QrCode className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="flex flex-col text-left">
            <span className="font-headline text-label-lg font-bold tabular-nums text-on-primary">
              Pay {amountText} with UPI
            </span>
            <span className="text-xs font-medium text-on-primary/80">
              Opens your UPI app with the exact amount
            </span>
          </div>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-on-primary" aria-hidden="true" />
      </a>

      <div className="flex flex-wrap items-center gap-2 border-b border-outline-subtle pb-3">
        <span className="inline-flex items-center gap-1 rounded-full bg-surface-container px-2.5 py-1 text-xs font-semibold text-on-surface">
          <Wallet className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
          GPay
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-surface-container px-2.5 py-1 text-xs font-semibold text-on-surface">
          <Smartphone className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
          PhonePe
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-surface-container px-2.5 py-1 text-xs font-semibold text-on-surface">
          <QrCode className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
          Paytm
        </span>
      </div>

      <div className="flex flex-col gap-2 rounded-md bg-surface p-3">
        <div className="flex flex-col gap-0.5">
          <p className="text-xs font-semibold text-on-surface">
            UPI not opening? Pay to:
          </p>
          <p className="break-all font-mono text-sm font-semibold text-primary-text">
            {upi.upi_id}
          </p>
          <p className="text-xs text-on-surface-variant">
            Enter the exact amount:{" "}
            <span className="font-semibold tabular-nums text-on-surface">
              {amountText}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-outline bg-surface-card px-4 text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-success" aria-hidden="true" />
              <span>UPI ID copied</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy UPI ID</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
