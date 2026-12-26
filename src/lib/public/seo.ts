import type { RestaurantTimings, WeekdayKey } from "@/types/database";
import type { PublicSiteData } from "@/types/site";
import { hasAnyTimings, isOpenTiming, WEEKDAY_ORDER } from "@/lib/timezone";

const SCHEMA_DAY_MAP: Record<WeekdayKey, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

/**
 * Returns the normalized origin URL from NEXT_PUBLIC_APP_URL (no trailing slash), or null.
 */
export function getSiteOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Builds an absolute URL using NEXT_PUBLIC_APP_URL when set, otherwise returns the input path/URL.
 */
export function toAbsoluteUrl(pathOrUrl: string, origin: string | null): string | undefined {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  if (!origin) return undefined;
  const normalizedPath = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${origin}${normalizedPath}`;
}

/**
 * Picks the best Open Graph / JSON-LD image URL (first gallery photo, else logo).
 */
export function pickPublicShareImage(
  gallery: { image_url: string }[],
  logoUrl: string | null,
  origin: string | null
): string | undefined {
  const candidate = gallery[0]?.image_url ?? logoUrl ?? null;
  if (!candidate) return undefined;
  return toAbsoluteUrl(candidate, origin);
}

/**
 * Builds a clean meta description (tagline, or first 155 chars of about).
 */
export function buildPublicDescription(
  tagline: string | null,
  about: string | null,
  fallbackName: string
): string {
  const cleanTagline = tagline?.trim();
  if (cleanTagline) return cleanTagline;

  const cleanAbout = about?.replace(/\s+/g, " ").trim();
  if (cleanAbout) {
    return cleanAbout.length > 155
      ? `${cleanAbout.slice(0, 152).trimEnd()}...`
      : cleanAbout;
  }

  return `${fallbackName} — menu, opening hours, and contact details.`;
}

function buildOpeningHoursSpecification(timings: RestaurantTimings) {
  if (!hasAnyTimings(timings)) return undefined;

  const specs: Array<{
    "@type": "OpeningHoursSpecification";
    dayOfWeek: string;
    opens: string;
    closes: string;
  }> = [];

  for (const day of WEEKDAY_ORDER) {
    const entry = timings[day];
    if (isOpenTiming(entry)) {
      specs.push({
        "@type": "OpeningHoursSpecification",
        dayOfWeek: SCHEMA_DAY_MAP[day],
        opens: entry.open,
        closes: entry.close,
      });
    }
  }

  return specs.length > 0 ? specs : undefined;
}

/**
 * Builds safe Schema.org Restaurant JSON-LD (never includes gstin, ids, or tokens).
 */
export function buildRestaurantJsonLd(
  data: PublicSiteData,
  origin: string | null
): Record<string, unknown> {
  const { restaurant, profile, gallery } = data;
  const url = origin ? `${origin}/` : undefined;
  const image = pickPublicShareImage(gallery, restaurant.logo_url, origin);
  const openingHoursSpecification = buildOpeningHoursSpecification(profile.timings);

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: restaurant.name,
  };

  if (url) jsonLd.url = url;
  if (restaurant.phone) jsonLd.telephone = restaurant.phone;
  if (restaurant.address) {
    jsonLd.address = {
      "@type": "PostalAddress",
      streetAddress: restaurant.address,
    };
  }
  if (image) jsonLd.image = image;
  if (openingHoursSpecification) {
    jsonLd.openingHoursSpecification = openingHoursSpecification;
  }
  if (profile.public_menu_enabled && origin) {
    jsonLd.hasMenu = `${origin}/menu`;
  }

  return jsonLd;
}

/**
 * Serializes JSON-LD safely by escaping every '<' character as \u003c.
 */
export function serializeJsonLd(payload: Record<string, unknown>): string {
  return JSON.stringify(payload).replace(/</g, "\\u003c");
}
