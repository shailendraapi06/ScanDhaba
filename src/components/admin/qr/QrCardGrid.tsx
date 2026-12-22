"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  FileDown,
  Loader2,
  Printer,
  QrCode,
} from "lucide-react";
import {
  addTableAction,
  generateTablesAction,
  regenerateTableQrAction,
  removeTableAction,
  renameTableAction,
  type TableWithStatus,
} from "@/app/admin/(panel)/qr/actions";
import {
  buildTableUrl,
  isLocalAppUrl,
  resolveAppUrl,
} from "@/lib/qr/buildTableUrl";
import { renderQrDataUrl } from "@/lib/qr/renderQr";
import { downloadTentCardPng } from "@/lib/qr/exportCard";
import { downloadAllQrPdf } from "@/lib/qr/exportPdf";
import { useToast } from "@/components/ui/toast";
import { TableGenerator } from "@/components/admin/qr/TableGenerator";
import { TentCard } from "@/components/admin/qr/TentCard";
import { QrCard } from "@/components/admin/qr/QrCard";
import {
  RegenerateQrDialog,
  RemoveTableDialog,
  RenameTableDialog,
} from "@/components/admin/qr/ConfirmDialogs";

interface QrCardGridProps {
  restaurantName: string;
  restaurantSlug: string;
  logoUrl: string | null;
  appUrl: string;
  initialTables: TableWithStatus[];
}

const subscribeNoop = () => () => {};
const getClientOrigin = () => window.location.origin;
const getServerOrigin = () => "";

function chunkIntoPages<T>(items: T[], size: number): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    pages.push(items.slice(i, i + size));
  }
  return pages;
}

export function QrCardGrid({
  restaurantName,
  restaurantSlug,
  logoUrl,
  appUrl,
  initialTables,
}: QrCardGridProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [tables, setTables] = useState<TableWithStatus[]>(initialTables);
  const [prevInitialTables, setPrevInitialTables] =
    useState<TableWithStatus[]>(initialTables);
  if (initialTables !== prevInitialTables) {
    setPrevInitialTables(initialTables);
    setTables(initialTables);
  }

  const [tableCount, setTableCount] = useState<number>(
    initialTables.length > 0 ? initialTables.length : 5
  );
  const [qrUrls, setQrUrls] = useState<Record<string, string>>({});
  const [samplePreviewQr, setSamplePreviewQr] = useState<string | null>(null);

  const [generating, setGenerating] = useState(false);
  const [addingOne, setAddingOne] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [pdfProgress, setPdfProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);

  const [renameTarget, setRenameTarget] = useState<TableWithStatus | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);

  const [regenTarget, setRegenTarget] = useState<TableWithStatus | null>(null);
  const [regenerating, setRegenerating] = useState(false);

  const [removeTarget, setRemoveTarget] = useState<TableWithStatus | null>(null);
  const [removing, setRemoving] = useState(false);

  const [printSingleId, setPrintSingleId] = useState<string | null>(null);

  const browserOrigin = useSyncExternalStore(
    subscribeNoop,
    getClientOrigin,
    getServerOrigin
  );
  const effectiveAppUrl = resolveAppUrl(appUrl, browserOrigin);
  const showLocalWarning = isLocalAppUrl(effectiveAppUrl);

  // Build QR URLs in memory only (never logged or displayed as plain token text).
  const tableLinks = useMemo(() => {
    const map: Record<string, string> = {};
    for (const table of tables) {
      map[table.id] = buildTableUrl(
        effectiveAppUrl,
        restaurantSlug,
        table.qr_token
      );
    }
    return map;
  }, [tables, effectiveAppUrl, restaurantSlug]);

  // Render on-screen QR images client-side using the qrcode library.
  useEffect(() => {
    let cancelled = false;

    async function renderMissing() {
      const nextEntries: [string, string][] = [];
      for (const table of tables) {
        const key = `${table.id}:${table.qr_token}:${effectiveAppUrl}`;
        if (qrUrls[key]) continue;
        const url = tableLinks[table.id];
        if (!url) continue;
        try {
          const dataUrl = await renderQrDataUrl(url, {
            width: 360,
            errorCorrectionLevel: "Q",
          });
          nextEntries.push([key, dataUrl]);
        } catch {
          // Leave blank; user can retry refresh.
        }
      }

      if (!cancelled && nextEntries.length > 0) {
        setQrUrls((prev) => {
          const updated = { ...prev };
          for (const [key, dataUrl] of nextEntries) {
            updated[key] = dataUrl;
          }
          return updated;
        });
      }
    }

    void renderMissing();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tables, tableLinks, effectiveAppUrl]);

  // Sample preview QR shown when there are no tables yet.
  useEffect(() => {
    if (tables.length > 0) return;
    let cancelled = false;
    const sampleUrl = `${effectiveAppUrl.trim().replace(/\/+$/, "")}/r/${encodeURIComponent(restaurantSlug)}`;
    void renderQrDataUrl(sampleUrl, {
      width: 320,
      errorCorrectionLevel: "Q",
    }).then((dataUrl) => {
      if (!cancelled) setSamplePreviewQr(dataUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [tables.length, effectiveAppUrl, restaurantSlug]);

  // Reset single-table print scope after the browser print dialog finishes.
  useEffect(() => {
    function handleAfterPrint() {
      setPrintSingleId(null);
    }
    window.addEventListener("afterprint", handleAfterPrint);
    return () => window.removeEventListener("afterprint", handleAfterPrint);
  }, []);

  function getQrDataUrl(table: TableWithStatus): string | null {
    return qrUrls[`${table.id}:${table.qr_token}:${effectiveAppUrl}`] ?? null;
  }

  async function handleGenerate() {
    setGenerating(true);
    try {
      const result = await generateTablesAction({ count: tableCount });
      if (!result.ok) {
        showToast(result.error, "error");
        return;
      }
      showToast(result.message, "success");
      router.refresh();
    } catch {
      showToast("Cannot connect right now. Please try again.", "error");
    } finally {
      setGenerating(false);
    }
  }

  async function handleAddOne() {
    setAddingOne(true);
    try {
      const result = await addTableAction();
      if (!result.ok) {
        showToast(result.error, "error");
        return;
      }
      setTables((prev) => [...prev, result.table]);
      setTableCount((prev) => Math.max(prev, tables.length + 1));
      showToast(result.message, "success");
      router.refresh();
    } catch {
      showToast("Cannot connect right now. Please try again.", "error");
    } finally {
      setAddingOne(false);
    }
  }

  async function handleRenameConfirm(label: string) {
    if (!renameTarget) return;
    setRenameError(null);
    setRenaming(true);
    try {
      const result = await renameTableAction({ id: renameTarget.id, label });
      if (!result.ok) {
        setRenameError(result.error);
        return;
      }
      setTables((prev) =>
        prev.map((t) =>
          t.id === result.id ? { ...t, label: result.label } : t
        )
      );
      setRenameTarget(null);
      showToast("Table renamed", "success");
      router.refresh();
    } catch {
      setRenameError("Cannot connect right now. Please try again.");
    } finally {
      setRenaming(false);
    }
  }

  async function handleRegenerateConfirm() {
    if (!regenTarget) return;
    setRegenerating(true);
    try {
      const result = await regenerateTableQrAction({ id: regenTarget.id });
      if (!result.ok) {
        setRegenTarget(null);
        showToast(result.error, "error");
        return;
      }
      setTables((prev) =>
        prev.map((t) =>
          t.id === result.id ? { ...t, qr_token: result.qr_token } : t
        )
      );
      setRegenTarget(null);
      showToast("New QR code generated. Please print and replace it.", "success");
      router.refresh();
    } catch {
      setRegenTarget(null);
      showToast("Cannot connect right now. Please try again.", "error");
    } finally {
      setRegenerating(false);
    }
  }

  async function handleRemoveConfirm() {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      const result = await removeTableAction({ id: removeTarget.id });
      if (!result.ok) {
        setRemoveTarget(null);
        showToast(result.error, "error");
        return;
      }
      setTables((prev) => prev.filter((t) => t.id !== result.id));
      setRemoveTarget(null);
      showToast(result.message, "success");
      router.refresh();
    } catch {
      setRemoveTarget(null);
      showToast("Cannot connect right now. Please try again.", "error");
    } finally {
      setRemoving(false);
    }
  }

  async function handleCopyLink(table: TableWithStatus): Promise<boolean> {
    const link = tableLinks[table.id];
    if (!link) return false;
    try {
      await navigator.clipboard.writeText(link);
      showToast(`Link copied for ${table.label}`, "success");
      return true;
    } catch {
      showToast("Could not copy link. Please try again.", "error");
      return false;
    }
  }

  async function handleDownloadOne(table: TableWithStatus) {
    const link = tableLinks[table.id];
    if (!link) return;
    setDownloadingId(table.id);
    try {
      await downloadTentCardPng({
        restaurantName,
        restaurantSlug,
        logoUrl,
        tableLabel: table.label,
        tableUrl: link,
      });
    } catch {
      showToast("Could not download QR card. Please try again.", "error");
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleDownloadPdf() {
    if (tables.length === 0) return;
    setPdfProgress({ done: 0, total: tables.length });
    try {
      await downloadAllQrPdf(
        restaurantSlug,
        tables.map((table) => ({
          restaurantName,
          restaurantSlug,
          logoUrl,
          tableLabel: table.label,
          tableUrl: tableLinks[table.id],
        })),
        (done, total) => setPdfProgress({ done, total })
      );
      showToast("PDF downloaded", "success");
    } catch {
      showToast("Could not create PDF. Please try again.", "error");
    } finally {
      setPdfProgress(null);
    }
  }

  function handlePrintAll() {
    setPrintSingleId(null);
    setTimeout(() => window.print(), 60);
  }

  function handlePrintOne(table: TableWithStatus) {
    setPrintSingleId(table.id);
    setTimeout(() => window.print(), 60);
  }

  const generatingPdf = pdfProgress !== null;
  const anyBusy =
    generating || addingOne || renaming || regenerating || removing || generatingPdf;

  const previewTable = tables[0] ?? null;
  const previewQr = previewTable ? getQrDataUrl(previewTable) : samplePreviewQr;

  const tablesToPrint = printSingleId
    ? tables.filter((t) => t.id === printSingleId)
    : tables;
  const printPages = chunkIntoPages(tablesToPrint, 4);

  return (
    <>
      {/* Screen UI (hidden during @media print) */}
      <div className="flex flex-col gap-4 print:hidden lg:gap-6">
        {showLocalWarning ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-warning/40 bg-warning-container px-4 py-3 text-body-sm font-medium text-on-warning-container"
          >
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0"
              aria-hidden="true"
            />
            <span>
              These QR codes point to a local address and will not work for
              customers. Set{" "}
              <code className="rounded bg-white/70 px-1 py-0.5 font-mono text-label-sm">
                NEXT_PUBLIC_APP_URL
              </code>{" "}
              to your live website address before printing.
            </span>
          </div>
        ) : null}

        {/* Header */}
        <header className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
          <div className="min-w-0">
            <h1 className="text-headline-lg font-bold text-on-surface">
              Table QR Codes
            </h1>
            <p className="text-body-sm text-on-surface-variant lg:text-body-md">
              Print and place these on your tables so guests can scan and order.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center">
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={anyBusy || tables.length === 0}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md bg-charcoal px-4 text-label-md font-semibold text-on-charcoal shadow-sm transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 lg:px-5 lg:text-label-lg"
            >
              {generatingPdf ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  <span className="tabular-nums">
                    {pdfProgress.done}/{pdfProgress.total}
                  </span>
                </>
              ) : (
                <>
                  <FileDown className="h-5 w-5" aria-hidden="true" />
                  <span>
                    <span className="sm:hidden">Download PDF</span>
                    <span className="hidden sm:inline">Download All as PDF</span>
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handlePrintAll}
              disabled={anyBusy || tables.length === 0}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md border border-outline-admin bg-surface-card px-4 text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50 lg:px-5 lg:text-label-lg"
            >
              <Printer className="h-5 w-5" aria-hidden="true" />
              <span>Print All</span>
            </button>
          </div>
        </header>

        {/* Top row: Table count stepper + Tent-Card preview */}
        <section className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-3 lg:gap-6">
          <TableGenerator
            count={tableCount}
            activeCount={tables.length}
            generating={generating}
            addingOne={addingOne}
            onCountChange={setTableCount}
            onGenerate={() => void handleGenerate()}
            onAddOne={() => void handleAddOne()}
          />

          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-outline-variant bg-primary-container/50 p-4">
            <span className="text-label-sm font-semibold uppercase tracking-wide text-on-primary-container-admin">
              Tent-Card Preview
            </span>
            <TentCard
              restaurantName={restaurantName}
              logoUrl={logoUrl}
              tableLabel={previewTable?.label ?? "Table 1"}
              qrDataUrl={previewQr}
              compact
            />
          </div>
        </section>

        {/* QR Grid or Empty State */}
        {tables.length === 0 ? (
          <section className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-outline-admin bg-surface-card p-8 text-center lg:p-12">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-container text-on-primary-container-admin">
              <QrCode className="h-8 w-8" aria-hidden="true" />
            </div>
            <h2 className="text-headline-md font-bold text-on-surface">
              No tables yet
            </h2>
            <p className="max-w-sm text-body-md text-on-surface-variant">
              Pick how many tables you have above and tap{" "}
              <span className="font-semibold text-on-surface">
                Generate QR Codes
              </span>{" "}
              to create your printable table cards.
            </p>
          </section>
        ) : (
          <section
            aria-label="Table QR cards"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {tables.map((table) => (
              <QrCard
                key={table.id}
                table={table}
                restaurantName={restaurantName}
                qrDataUrl={getQrDataUrl(table)}
                downloading={downloadingId === table.id}
                disabled={anyBusy}
                onDownload={() => void handleDownloadOne(table)}
                onPrint={() => handlePrintOne(table)}
                onCopyLink={() => handleCopyLink(table)}
                onRename={() => {
                  setRenameError(null);
                  setRenameTarget(table);
                }}
                onRegenerate={() => setRegenTarget(table)}
                onRemove={() => setRemoveTarget(table)}
              />
            ))}
          </section>
        )}
      </div>

      {/* Print-only A4 2x2 sheet layout with cut guides */}
      <div className="qr-print-sheet hidden print:block" aria-hidden="true">
        {printPages.map((pageTables, pageIdx) => (
          <div
            key={pageIdx}
            className={
              printSingleId
                ? "flex min-h-[265mm] items-center justify-center"
                : "qr-print-page"
            }
          >
            {pageTables.map((table) => (
              <div
                key={table.id}
                className={
                  printSingleId
                    ? "flex w-[120mm] items-center justify-center"
                    : "qr-print-cell"
                }
              >
                <TentCard
                  restaurantName={restaurantName}
                  logoUrl={logoUrl}
                  tableLabel={table.label}
                  qrDataUrl={getQrDataUrl(table)}
                  className="shadow-none"
                />
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Dialogs */}
      <RenameTableDialog
        table={renameTarget}
        loading={renaming}
        error={renameError}
        onCancel={() => {
          setRenameTarget(null);
          setRenameError(null);
        }}
        onConfirm={(label) => void handleRenameConfirm(label)}
      />

      <RegenerateQrDialog
        table={regenTarget}
        loading={regenerating}
        onCancel={() => setRegenTarget(null)}
        onConfirm={() => void handleRegenerateConfirm()}
      />

      <RemoveTableDialog
        table={removeTarget}
        loading={removing}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={() => void handleRemoveConfirm()}
      />
    </>
  );
}
