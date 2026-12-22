/**
 * Single source of truth for table QR links.
 * Format: {appUrl}/r/{restaurant_slug}?t={qr_token}
 * Strips any trailing slashes from baseUrl.
 */
export function buildTableUrl(
  baseUrl: string,
  restaurantSlug: string,
  qrToken: string
): string {
  const cleanBase = baseUrl.trim().replace(/\/+$/, "");
  return `${cleanBase}/r/${encodeURIComponent(restaurantSlug)}?t=${encodeURIComponent(qrToken)}`;
}

function normalizeOrigin(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? "").trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Resolves the effective base URL for QR links.
 * - On any real (non-local) domain (e.g. https://scandhaba.vercel.app, custom
 *   domain, preview URL, or LAN IP), always uses the active request/browser
 *   origin so QRs always match the real site being visited.
 * - When viewing from localhost/loopback, prefers a non-local configured
 *   NEXT_PUBLIC_APP_URL (so local Wi-Fi phone testing still works from
 *   localhost), otherwise falls back to the local origin.
 */
export function resolveAppUrl(
  configuredUrl: string | null | undefined,
  requestOrigin: string | null | undefined
): string {
  const current = normalizeOrigin(requestOrigin);
  const configured = normalizeOrigin(configuredUrl);

  if (current && !isLocalAppUrl(current)) {
    return current;
  }

  if (configured && !isLocalAppUrl(configured)) {
    return configured;
  }

  return current ?? configured ?? "";
}

/**
 * Returns true if the configured app URL points to localhost / loopback.
 */
export function isLocalAppUrl(baseUrl: string): boolean {
  const trimmed = baseUrl.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "[::1]" ||
      host === "0.0.0.0"
    );
  } catch {
    return /localhost|127\.0\.0\.1/i.test(trimmed);
  }
}

/**
 * Builds a clean lowercase filename slug from a table label.
 * e.g. "Table 5" -> "table-5", "Garden / Patio #2" -> "garden-patio-2"
 */
export function slugifyTableLabel(label: string): string {
  const cleaned = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "table";
}
