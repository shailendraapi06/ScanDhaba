"use client";

import { jsPDF } from "jspdf";
import {
  renderTentCardCanvas,
  type TentCardRenderInput,
} from "@/lib/qr/exportCard";

/**
 * Generates an A4 portrait PDF with 4 printable tent-cards per page (2x2 grid)
 * and light cut guides. Saves as {restaurant-slug}-qr-codes.pdf.
 */
export async function downloadAllQrPdf(
  restaurantSlug: string,
  cards: TentCardRenderInput[],
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  if (cards.length === 0) return;

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const outerMargin = 10;
  const gutter = 8;

  const cellWidth = (pageWidth - outerMargin * 2 - gutter) / 2; // 91 mm
  const cellHeight = (pageHeight - outerMargin * 2 - gutter) / 2; // 134.5 mm

  // Maintain 5:7 tent-card ratio inside each cell.
  const cardRatio = 1200 / 1680;
  let drawWidth = cellWidth;
  let drawHeight = drawWidth / cardRatio;
  if (drawHeight > cellHeight) {
    drawHeight = cellHeight;
    drawWidth = drawHeight * cardRatio;
  }

  for (let i = 0; i < cards.length; i++) {
    const slot = i % 4;
    if (i > 0 && slot === 0) {
      pdf.addPage();
    }

    // Draw light cut guides once per page
    if (slot === 0) {
      pdf.setDrawColor(180, 180, 180);
      pdf.setLineWidth(0.25);
      pdf.setLineDashPattern([2, 2], 0);
      // Vertical center cut line
      pdf.line(pageWidth / 2, 4, pageWidth / 2, pageHeight - 4);
      // Horizontal center cut line
      pdf.line(4, pageHeight / 2, pageWidth - 4, pageHeight / 2);
      pdf.setLineDashPattern([], 0);
    }

    const col = slot % 2;
    const row = Math.floor(slot / 2);
    const cellX = outerMargin + col * (cellWidth + gutter);
    const cellY = outerMargin + row * (cellHeight + gutter);

    const x = cellX + (cellWidth - drawWidth) / 2;
    const y = cellY + (cellHeight - drawHeight) / 2;

    const canvas = await renderTentCardCanvas(cards[i]);
    const pngDataUrl = canvas.toDataURL("image/png");
    pdf.addImage(pngDataUrl, "PNG", x, y, drawWidth, drawHeight, undefined, "FAST");

    onProgress?.(i + 1, cards.length);

    // Yield occasionally so the browser keeps painting the progress indicator.
    if ((i + 1) % 4 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  pdf.save(`${restaurantSlug}-qr-codes.pdf`);
}
