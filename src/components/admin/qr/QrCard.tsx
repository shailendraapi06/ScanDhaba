"use client";

import { useState } from "react";
import { Check, Copy, Download, Loader2, Printer } from "lucide-react";
import { TableMenu } from "@/components/admin/qr/TableMenu";
import type { TableWithStatus } from "@/app/admin/(panel)/qr/actions";

interface QrCardProps {
  table: TableWithStatus;
  restaurantName: string;
  qrDataUrl: string | null;
  downloading: boolean;
  disabled?: boolean;
  onDownload: () => void;
  onPrint: () => void;
  onCopyLink: () => Promise<boolean>;
  onRename: () => void;
  onRegenerate: () => void;
  onRemove: () => void;
}

export function QrCard({
  table,
  restaurantName,
  qrDataUrl,
  downloading,
  disabled = false,
  onDownload,
  onPrint,
  onCopyLink,
  onRename,
  onRegenerate,
  onRemove,
}: QrCardProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const ok = await onCopyLink();
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  }

  return (
    <article className="flex flex-col items-center gap-3 rounded-lg border border-outline-variant bg-surface-card p-4 shadow-sm lg:p-5">
      <div className="flex w-full items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-headline-md font-bold text-on-surface">
            {table.label}
          </h3>
          {table.hasOpenSession ? (
            <span className="mt-0.5 inline-block rounded-full bg-warning-container px-2 py-0.5 text-label-sm font-semibold text-on-warning-container">
              Active order
            </span>
          ) : null}
        </div>

        <TableMenu
          tableLabel={table.label}
          disabled={disabled}
          onRename={onRename}
          onRegenerate={onRegenerate}
          onRemove={onRemove}
        />
      </div>

      {/* Client-rendered QR code (never shows raw qr_token text) */}
      <div className="flex h-40 w-40 items-center justify-center rounded-md border border-outline-variant bg-white p-2">
        {qrDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrDataUrl}
            alt={`QR code for ${table.label}`}
            className="h-full w-full object-contain"
          />
        ) : (
          <div
            aria-hidden="true"
            className="h-full w-full animate-pulse rounded bg-surface-container"
          />
        )}
      </div>

      <p className="w-full truncate text-center text-body-sm text-on-surface-variant">
        {restaurantName}
      </p>

      <div className="grid w-full grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onDownload}
          disabled={disabled || downloading || !qrDataUrl}
          className="flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-md bg-surface-container text-label-md font-semibold text-on-surface transition-colors hover:bg-outline disabled:cursor-not-allowed disabled:opacity-50"
        >
          {downloading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Download</span>
        </button>

        <button
          type="button"
          onClick={onPrint}
          disabled={disabled || !qrDataUrl}
          className="flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-md bg-surface-container text-label-md font-semibold text-on-surface transition-colors hover:bg-outline disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>Print</span>
        </button>
      </div>

      <button
        type="button"
        onClick={() => void handleCopy()}
        disabled={disabled}
        className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-outline-admin bg-surface-card text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50"
      >
        {copied ? (
          <>
            <Check className="h-4 w-4 text-success" aria-hidden="true" />
            <span>Link copied</span>
          </>
        ) : (
          <>
            <Copy className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
            <span>Copy link</span>
          </>
        )}
      </button>
    </article>
  );
}
