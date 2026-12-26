import { toJpeg } from "html-to-image";
import { jsPDF } from "jspdf";
import type { BillSize } from "@/types/bill";

const THERMAL_WIDTH_MM: Record<Exclude<BillSize, "a4">, number> = {
  thermal80: 80,
  thermal58: 58,
};

const PRINT_STYLE_ID = "scandhaba-bill-print-style";
const PRINT_BODY_CLASS = "bill-printing-active";

function sanitizeFileBase(billLabel: string): string {
  return billLabel.trim().replace(/[^A-Za-z0-9_-]/g, "") || "bill";
}

function triggerDownload(url: string, filename: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

async function waitForFonts(): Promise<void> {
  if (typeof document === "undefined") return;
  if ("fonts" in document && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue even if font loading throws.
    }
  }
}

function isLikelyBlankJpeg(dataUrl: string): boolean {
  // A valid rendered receipt JPEG is always significantly larger than ~1.5 KB.
  return !dataUrl || !dataUrl.startsWith("data:image/jpeg") || dataUrl.length < 1800;
}

async function captureElementToJpeg(
  element: HTMLElement,
  options: { pixelRatio: number; quality: number; hideLogo?: boolean }
): Promise<string> {
  await waitForFonts();

  const captureOptions = {
    backgroundColor: "#FFFFFF",
    pixelRatio: options.pixelRatio,
    quality: options.quality,
    cacheBust: true,
    waitForFonts: true,
    stabilizationAttempts: 2,
    filter: (domNode: HTMLElement) => {
      if (
        options.hideLogo &&
        domNode instanceof HTMLElement &&
        domNode.dataset?.billLogo === "true"
      ) {
        return false;
      }
      return true;
    },
  };

  let dataUrl = await toJpeg(element, captureOptions);

  // Safari occasionally produces a blank first capture; retry once cleanly.
  if (isLikelyBlankJpeg(dataUrl)) {
    await new Promise((resolve) => window.setTimeout(resolve, 120));
    dataUrl = await toJpeg(element, captureOptions);
  }

  return dataUrl;
}

async function renderReceiptJpeg(element: HTMLElement, quality = 0.94): Promise<string> {
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const pixelRatio = Math.min(3, Math.max(2, Math.round(dpr)));

  try {
    return await captureElementToJpeg(element, { pixelRatio, quality });
  } catch {
    // Fallback when a remote restaurant logo taints the canvas or blocks CORS.
    return captureElementToJpeg(element, {
      pixelRatio,
      quality,
      hideLogo: true,
    });
  }
}

function loadImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("Failed to read captured receipt image."));
    img.src = dataUrl;
  });
}

/**
 * Exports the unscaled receipt element as `{billLabel}.jpg`.
 */
export async function downloadBillJpg(
  element: HTMLElement,
  billLabel: string
): Promise<void> {
  const dataUrl = await renderReceiptJpeg(element, 0.92);
  triggerDownload(dataUrl, `${sanitizeFileBase(billLabel)}.jpg`);
}

/**
 * Exports the unscaled receipt element as an image-based `{billLabel}.pdf`.
 * - Thermal 80mm / 58mm: exact receipt width with continuous dynamic height.
 * - A4: 210x297mm portrait with 10mm margins (190mm content width), split across
 *   multiple pages automatically when taller than one printable page.
 */
export async function downloadBillPdf(
  element: HTMLElement,
  billLabel: string,
  size: BillSize
): Promise<void> {
  const dataUrl = await renderReceiptJpeg(element, 0.95);
  const { width: imgWidth, height: imgHeight } = await loadImageDimensions(dataUrl);
  if (imgWidth <= 0 || imgHeight <= 0) {
    throw new Error("Invalid captured receipt dimensions.");
  }

  const filename = `${sanitizeFileBase(billLabel)}.pdf`;

  if (size === "thermal80" || size === "thermal58") {
    const pageWidthMm = THERMAL_WIDTH_MM[size];
    const pageHeightMm = Math.max(40, (imgHeight / imgWidth) * pageWidthMm);
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: [pageWidthMm, pageHeightMm],
      compress: true,
    });
    pdf.addImage(dataUrl, "JPEG", 0, 0, pageWidthMm, pageHeightMm, undefined, "FAST");
    pdf.save(filename);
    return;
  }

  // A4 portrait with 10mm margins on every side.
  const marginMm = 10;
  const pageWidthMm = 210;
  const pageHeightMm = 297;
  const contentWidthMm = pageWidthMm - marginMm * 2; // 190mm
  const contentHeightMm = pageHeightMm - marginMm * 2; // 277mm
  const renderedHeightMm = (imgHeight / imgWidth) * contentWidthMm;

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  if (renderedHeightMm <= contentHeightMm + 0.5) {
    pdf.addImage(
      dataUrl,
      "JPEG",
      marginMm,
      marginMm,
      contentWidthMm,
      renderedHeightMm,
      undefined,
      "FAST"
    );
    pdf.save(filename);
    return;
  }

  // Slice tall A4 receipts cleanly across pages using vertical offset.
  let remainingHeightMm = renderedHeightMm;
  let pageIndex = 0;

  while (remainingHeightMm > 0.5) {
    if (pageIndex > 0) {
      pdf.addPage("a4", "portrait");
    }
    const yOffsetMm = marginMm - pageIndex * contentHeightMm;
    pdf.addImage(
      dataUrl,
      "JPEG",
      marginMm,
      yOffsetMm,
      contentWidthMm,
      renderedHeightMm,
      undefined,
      "FAST"
    );
    // White mask strips keep top/bottom 10mm margins clean on multi-page slices.
    pdf.setFillColor(255, 255, 255);
    pdf.rect(0, 0, pageWidthMm, marginMm, "F");
    pdf.rect(0, pageHeightMm - marginMm, pageWidthMm, marginMm, "F");

    remainingHeightMm -= contentHeightMm;
    pageIndex += 1;
  }

  pdf.save(filename);
}

/**
 * Opens the browser print dialog scoped exclusively to `#bill-print-root` with an
 * exact @page size rule for the selected paper width. Cleans up on `afterprint`.
 */
export function printBill(size: BillSize): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const existingStyle = document.getElementById(PRINT_STYLE_ID);
  if (existingStyle) {
    existingStyle.remove();
  }

  const pageRule =
    size === "a4"
      ? "@page { size: A4 portrait; margin: 10mm; }"
      : size === "thermal80"
        ? "@page { size: 80mm auto; margin: 0; }"
        : "@page { size: 58mm auto; margin: 0; }";

  const widthRule =
    size === "a4"
      ? "width: 100% !important; max-width: 190mm !important; margin: 0 auto !important;"
      : size === "thermal80"
        ? "width: 80mm !important; margin: 0 !important;"
        : "width: 58mm !important; margin: 0 !important;";

  const styleEl = document.createElement("style");
  styleEl.id = PRINT_STYLE_ID;
  styleEl.textContent = `
    ${pageRule}
    @media print {
      html, body.${PRINT_BODY_CLASS} {
        margin: 0 !important;
        padding: 0 !important;
        background: #FFFFFF !important;
        overflow: visible !important;
      }
      body.${PRINT_BODY_CLASS} > *:not(#bill-print-portal) {
        display: none !important;
      }
      body.${PRINT_BODY_CLASS} #bill-print-portal {
        display: block !important;
        position: static !important;
        left: 0 !important;
        top: 0 !important;
        width: auto !important;
        height: auto !important;
        overflow: visible !important;
        visibility: visible !important;
        opacity: 1 !important;
        background: #FFFFFF !important;
        z-index: 999999 !important;
      }
      body.${PRINT_BODY_CLASS} #bill-print-root {
        display: block !important;
        ${widthRule}
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
      }
    }
  `;

  document.head.appendChild(styleEl);
  document.body.classList.add(PRINT_BODY_CLASS);

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    styleEl.remove();
    document.body.classList.remove(PRINT_BODY_CLASS);
    window.removeEventListener("afterprint", cleanup);
  };

  window.addEventListener("afterprint", cleanup);

  // Allow style injection to settle before triggering print.
  window.setTimeout(() => {
    try {
      window.print();
    } catch {
      cleanup();
    }
  }, 60);

  // Safety cleanup for browsers that skip `afterprint` (e.g. cancelled in some WebViews).
  window.setTimeout(cleanup, 60_000);
}
