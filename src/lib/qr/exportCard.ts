"use client";

import { renderQrDataUrl } from "@/lib/qr/renderQr";
import { slugifyTableLabel } from "@/lib/qr/buildTableUrl";

export interface TentCardRenderInput {
  restaurantName: string;
  restaurantSlug: string;
  logoUrl: string | null;
  tableLabel: string;
  tableUrl: string;
}

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 1680; // 5:7 printable tent-card aspect ratio

function loadImage(src: string, anonymous = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (anonymous) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image load failed"));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawWrappedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) {
    lines.push(current);
  }

  let y = startY;
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (i === maxLines - 1 && ctx.measureText(line).width > maxWidth) {
      while (line.length > 1 && ctx.measureText(`${line}…`).width > maxWidth) {
        line = line.slice(0, -1);
      }
      line = `${line}…`;
    }
    ctx.fillText(line, centerX, y);
    y += lineHeight;
  }

  return y;
}

/**
 * Renders a crisp printable tent-card (1200x1680px) onto a canvas.
 * Plain white background with brand orange accents, also readable in B&W print.
 * Silently skips the restaurant logo if it fails to load (e.g. CORS error).
 */
export async function renderTentCardCanvas(
  input: TentCardRenderInput
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create canvas context.");
  }

  // White background + subtle border
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  drawRoundedRect(ctx, 24, 24, CARD_WIDTH - 48, CARD_HEIGHT - 48, 40);
  ctx.strokeStyle = "#E5E7EB";
  ctx.lineWidth = 6;
  ctx.stroke();

  // Brand orange top accent bar (readable in grayscale too)
  drawRoundedRect(ctx, 24, 24, CARD_WIDTH - 48, 36, 18);
  ctx.fillStyle = "#F97316";
  ctx.fill();
  ctx.fillRect(24, 42, CARD_WIDTH - 48, 18);

  const centerX = CARD_WIDTH / 2;
  let cursorY = 128;

  // Optional logo (silent fallback if missing or blocked by CORS)
  if (input.logoUrl) {
    try {
      const logoImg = await loadImage(input.logoUrl, true);
      const boxSize = 136;
      const boxX = centerX - boxSize / 2;

      ctx.save();
      drawRoundedRect(ctx, boxX, cursorY, boxSize, boxSize, 24);
      ctx.clip();

      // Object-cover fit
      const scale = Math.max(
        boxSize / logoImg.naturalWidth,
        boxSize / logoImg.naturalHeight
      );
      const drawW = logoImg.naturalWidth * scale;
      const drawH = logoImg.naturalHeight * scale;
      ctx.drawImage(
        logoImg,
        boxX + (boxSize - drawW) / 2,
        cursorY + (boxSize - drawH) / 2,
        drawW,
        drawH
      );
      ctx.restore();

      drawRoundedRect(ctx, boxX, cursorY, boxSize, boxSize, 24);
      ctx.strokeStyle = "#E5E7EB";
      ctx.lineWidth = 3;
      ctx.stroke();

      cursorY += boxSize + 36;
    } catch {
      // Silently continue without logo if it fails to load.
    }
  } else {
    // Simple geometric brand square when no logo is uploaded
    const boxSize = 96;
    drawRoundedRect(ctx, centerX - boxSize / 2, cursorY, boxSize, boxSize, 22);
    ctx.fillStyle = "#F97316";
    ctx.fill();
    ctx.fillStyle = "#1F2937";
    ctx.font = "700 44px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const initial = input.restaurantName.trim().charAt(0).toUpperCase() || "S";
    ctx.fillText(initial, centerX, cursorY + boxSize / 2 + 2);
    cursorY += boxSize + 36;
  }

  // Restaurant name
  ctx.fillStyle = "#1F2937";
  ctx.font = "700 56px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  cursorY = drawWrappedCenteredText(
    ctx,
    input.restaurantName,
    centerX,
    cursorY,
    CARD_WIDTH - 160,
    68,
    2
  );

  // Orange divider line
  cursorY += 16;
  ctx.fillStyle = "#F97316";
  drawRoundedRect(ctx, centerX - 90, cursorY, 180, 8, 4);
  ctx.fill();

  // High-res QR code (1024px source, drawn crisp at 740px on card)
  const qrSize = 740;
  const qrTop = Math.max(cursorY + 46, 450);
  const qrDataUrl = await renderQrDataUrl(input.tableUrl, {
    width: 1024,
    errorCorrectionLevel: "Q",
  });
  const qrImg = await loadImage(qrDataUrl, false);

  drawRoundedRect(
    ctx,
    centerX - qrSize / 2 - 20,
    qrTop - 20,
    qrSize + 40,
    qrSize + 40,
    28
  );
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#E5E7EB";
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.drawImage(qrImg, centerX - qrSize / 2, qrTop, qrSize, qrSize);

  // Large bold table label
  const labelY = qrTop + qrSize + 58;
  ctx.fillStyle = "#1F2937";
  ctx.font = "700 92px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  drawWrappedCenteredText(
    ctx,
    input.tableLabel,
    centerX,
    labelY,
    CARD_WIDTH - 140,
    100,
    1
  );

  // Instruction line
  ctx.fillStyle = "#4B5563";
  ctx.font = "500 40px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("Scan to view menu & order", centerX, labelY + 124);

  // Subtle bottom accent stripe
  drawRoundedRect(ctx, 24, CARD_HEIGHT - 44, CARD_WIDTH - 48, 20, 10);
  ctx.fillStyle = "#F97316";
  ctx.fill();

  return canvas;
}

/**
 * Downloads a single table tent-card as a high-res PNG:
 * {restaurant-slug}-{table-label-slug}.png
 */
export async function downloadTentCardPng(
  input: TentCardRenderInput
): Promise<void> {
  const canvas = await renderTentCardCanvas(input);
  const dataUrl = canvas.toDataURL("image/png");
  const filename = `${input.restaurantSlug}-${slugifyTableLabel(input.tableLabel)}.png`;

  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
