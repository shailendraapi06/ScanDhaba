"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Download,
  FileDown,
  ImageDown,
  Loader2,
  Printer,
  X,
} from "lucide-react";
import { BillSheet } from "@/components/bill/BillSheet";
import {
  downloadBillJpg,
  downloadBillPdf,
  printBill,
} from "@/lib/bill/exportBill";
import { cn } from "@/lib/utils";
import type { BillData, BillSize } from "@/types/bill";

const BILL_SIZE_STORAGE_KEY = "scandhaba.billSize";

const BILL_WIDTH_PX: Record<BillSize, number> = {
  thermal80: 302,
  thermal58: 219,
  a4: 794,
};

const SIZE_OPTIONS: ReadonlyArray<{ value: BillSize; label: string }> = [
  { value: "thermal80", label: "Thermal 80mm" },
  { value: "thermal58", label: "Thermal 58mm" },
  { value: "a4", label: "A4" },
];

function isValidBillSize(value: string | null): value is BillSize {
  return value === "thermal80" || value === "thermal58" || value === "a4";
}

function readStoredBillSize(): BillSize {
  if (typeof window === "undefined") return "thermal80";
  try {
    const saved = window.localStorage.getItem(BILL_SIZE_STORAGE_KEY);
    return isValidBillSize(saved) ? saved : "thermal80";
  } catch {
    return "thermal80";
  }
}

function writeStoredBillSize(size: BillSize): void {
  try {
    window.localStorage.setItem(BILL_SIZE_STORAGE_KEY, size);
  } catch {
    // Ignore storage errors in private browsing or restricted WebViews.
  }
}

interface BillDialogProps {
  open: boolean;
  bill: BillData | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onClose: () => void;
}

/**
 * Shared Bill preview modal (desktop) / bottom sheet (phone).
 * Displays a scaled visual preview while keeping an unscaled off-screen `#bill-print-root`
 * mounted in `document.body` so Print, PDF, and JPG always export crisp full-size output.
 */
export function BillDialog({
  open,
  bill,
  loading = false,
  error = null,
  onRetry,
  onClose,
}: BillDialogProps) {
  const [size, setSize] = useState<BillSize>("thermal80");
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [portalReady, setPortalReady] = useState(false);

  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const printRootRef = useRef<HTMLDivElement | null>(null);
  const [previewWidth, setPreviewWidth] = useState<number>(360);
  const [unscaledHeight, setUnscaledHeight] = useState<number>(0);

  // Restore saved paper size safely after mount.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSize(readStoredBillSize());
      setPortalReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Lock body scroll and listen for Escape while open.
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  // Clear stale export errors when reopened or bill/size changes.
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => setExportError(null), 0);
    return () => window.clearTimeout(timer);
  }, [open, bill?.label, size]);

  // Measure preview container and unscaled receipt height to compute exact preview scale.
  useEffect(() => {
    if (!open) return;

    const updateSizes = () => {
      if (previewContainerRef.current) {
        const innerWidth = Math.max(
          180,
          previewContainerRef.current.clientWidth - 24
        );
        setPreviewWidth(innerWidth);
      }
      if (printRootRef.current) {
        setUnscaledHeight(printRootRef.current.offsetHeight);
      }
    };

    const raf = window.requestAnimationFrame(updateSizes);
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateSizes)
        : null;

    if (ro) {
      if (previewContainerRef.current) {
        ro.observe(previewContainerRef.current);
      }
      if (printRootRef.current) {
        ro.observe(printRootRef.current);
      }
    }

    window.addEventListener("resize", updateSizes);
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", updateSizes);
    };
  }, [open, bill, size, portalReady]);

  if (!open) return null;

  const receiptWidthPx = BILL_WIDTH_PX[size];
  const scale = Math.min(1, previewWidth / receiptWidthPx);
  const scaledWidth = Math.round(receiptWidthPx * scale);
  const scaledHeight =
    unscaledHeight > 0 ? Math.round(unscaledHeight * scale) : undefined;

  function handleSelectSize(nextSize: BillSize) {
    setSize(nextSize);
    writeStoredBillSize(nextSize);
  }

  function handlePrint() {
    if (!bill || exporting !== null) return;
    setExportError(null);
    printBill(size);
  }

  async function handleDownloadPdf() {
    if (!bill || !printRootRef.current || exporting !== null) return;
    const targetNode = printRootRef.current.firstElementChild as HTMLElement | null;
    if (!targetNode) return;

    setExporting("pdf");
    setExportError(null);
    try {
      await downloadBillPdf(targetNode, bill.label, size);
    } catch {
      setExportError("Could not create the PDF. Please try again.");
    } finally {
      setExporting(null);
    }
  }

  async function handleDownloadJpg() {
    if (!bill || !printRootRef.current || exporting !== null) return;
    const targetNode = printRootRef.current.firstElementChild as HTMLElement | null;
    if (!targetNode) return;

    setExporting("jpg");
    setExportError(null);
    try {
      await downloadBillJpg(targetNode, bill.label);
    } catch {
      setExportError("Could not create the image. Please try again.");
    } finally {
      setExporting(null);
    }
  }

  const actionsDisabled = !bill || loading || Boolean(error) || exporting !== null;

  return (
    <>
      {/* Main Dialog / Phone Bottom Sheet */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bill-dialog-title"
        className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal/50 p-0 sm:items-center sm:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[20px] bg-surface-card shadow-xl sm:max-w-[540px] sm:rounded-lg">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-outline-variant px-4 py-3 sm:px-5">
            <div className="min-w-0">
              <h2
                id="bill-dialog-title"
                className="truncate text-title-lg font-bold text-on-surface"
              >
                {bill ? `Bill ${bill.label}` : "Bill Preview"}
              </h2>
              {bill ? (
                <p className="truncate text-label-sm text-on-surface-variant">
                  {bill.table_label} · {bill.restaurant.name}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bill preview"
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Paper size selector */}
          <div className="border-b border-outline-subtle bg-surface px-4 py-2.5 sm:px-5">
            <div
              role="radiogroup"
              aria-label="Paper size"
              className="grid grid-cols-3 gap-1.5 rounded-md bg-surface-container p-1"
            >
              {SIZE_OPTIONS.map((opt) => {
                const selected = size === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => handleSelectSize(opt.value)}
                    className={cn(
                      "min-h-[36px] cursor-pointer rounded-sm px-2 text-label-sm font-semibold transition-colors",
                      selected
                        ? "bg-surface-card text-on-surface shadow-sm"
                        : "text-on-surface-variant hover:text-on-surface"
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scaled Preview Viewport */}
          <div
            ref={previewContainerRef}
            className="flex-1 overflow-y-auto bg-surface-container px-3 py-4"
          >
            {loading ? (
              <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 text-center">
                <Loader2
                  className="h-7 w-7 animate-spin text-primary-text"
                  aria-hidden="true"
                />
                <p className="text-body-sm text-on-surface-variant">
                  Preparing bill preview…
                </p>
              </div>
            ) : error ? (
              <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 px-4 text-center">
                <p className="text-body-md font-medium text-error">{error}</p>
                {onRetry ? (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card px-5 text-label-md font-semibold text-on-surface hover:bg-surface"
                  >
                    Try again
                  </button>
                ) : null}
              </div>
            ) : bill ? (
              <div className="flex justify-center">
                <div
                  style={{
                    width: `${scaledWidth}px`,
                    height: scaledHeight ? `${scaledHeight}px` : "auto",
                  }}
                  className="overflow-hidden rounded-sm shadow-md"
                >
                  <div
                    style={{
                      width: `${receiptWidthPx}px`,
                      transform: `scale(${scale})`,
                      transformOrigin: "top left",
                    }}
                  >
                    <BillSheet bill={bill} size={size} />
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Action Buttons Footer */}
          <div className="flex flex-col gap-2 border-t border-outline-variant bg-surface-card px-4 pb-[calc(14px+env(safe-area-inset-bottom))] pt-3 sm:px-5 sm:pb-4">
            {exportError ? (
              <p
                role="alert"
                className="rounded-md bg-error-container px-3 py-2 text-center text-label-sm font-medium text-on-error-container"
              >
                {exportError}
              </p>
            ) : null}

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={actionsDisabled}
                onClick={handlePrint}
                className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-md bg-charcoal px-3 text-label-sm font-semibold text-on-charcoal transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Print</span>
              </button>

              <button
                type="button"
                disabled={actionsDisabled}
                onClick={() => void handleDownloadPdf()}
                className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-md border border-outline-admin bg-surface-card px-3 text-label-sm font-semibold text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50"
              >
                {exporting === "pdf" ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <FileDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{exporting === "pdf" ? "Saving…" : "PDF"}</span>
              </button>

              <button
                type="button"
                disabled={actionsDisabled}
                onClick={() => void handleDownloadJpg()}
                className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-md border border-outline-admin bg-surface-card px-3 text-label-sm font-semibold text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50"
              >
                {exporting === "jpg" ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <ImageDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{exporting === "jpg" ? "Saving…" : "JPG"}</span>
              </button>
            </div>

            {bill && !exportError ? (
              <p className="flex items-center justify-center gap-1 text-center text-[11px] text-on-surface-variant">
                <Download className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Image-based PDF for crisp rupee & Hindi text</span>
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {/* Off-screen unscaled portal used exclusively for Print, PDF, and JPG capture */}
      {portalReady && bill
        ? createPortal(
            <div
              id="bill-print-portal"
              aria-hidden="true"
              className="pointer-events-none fixed left-[-10000px] top-0 z-[-1] bg-white"
            >
              <div ref={printRootRef}>
                <BillSheet id="bill-print-root" bill={bill} size={size} />
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
