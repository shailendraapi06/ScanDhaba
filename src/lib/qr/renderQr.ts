"use client";

import QRCode from "qrcode";

/**
 * Generates a high-contrast black-on-white QR code PNG data URL on the client.
 * Never sends qr_token to any external QR service.
 */
export async function renderQrDataUrl(
  url: string,
  options?: { width?: number; errorCorrectionLevel?: "M" | "Q" }
): Promise<string> {
  const width = options?.width ?? 1024;
  const errorCorrectionLevel = options?.errorCorrectionLevel ?? "Q";

  return QRCode.toDataURL(url, {
    width,
    margin: 4,
    errorCorrectionLevel,
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
}
