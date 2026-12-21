/**
 * Single source of truth for table QR links.
 * Format: {NEXT_PUBLIC_APP_URL}/r/{restaurant_slug}?t={qr_token}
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
