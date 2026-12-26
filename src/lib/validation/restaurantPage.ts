import { z } from "zod";
import { addressSchema, phoneSchema } from "@/lib/admin/validation";
import type { WeekdayKey } from "@/types/database";

export const WEEKDAYS: { key: WeekdayKey; label: string }[] = [
  { key: "mon", label: "Monday" },
  { key: "tue", label: "Tuesday" },
  { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" },
  { key: "fri", label: "Friday" },
  { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
];

export const FEATURE_MAX_COUNT = 12;
export const FEATURE_MAX_LENGTH = 30;
export const GALLERY_MAX_PHOTOS = 10;

export const GSTIN_REGEX =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const FSSAI_REGEX = /^[0-9]{14}$/;
export const BILL_PREFIX_REGEX = /^[A-Z0-9]{1,6}$/;
export const WHATSAPP_DIGITS_REGEX = /^[0-9]{8,15}$/;
export const TIME_HHMM_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

const INSTAGRAM_HOSTS = new Set(["instagram.com", "www.instagram.com"]);
const FACEBOOK_HOSTS = new Set([
  "facebook.com",
  "www.facebook.com",
  "m.facebook.com",
  "fb.com",
]);

function nullableTrimmed(maxLen: number, label: string) {
  return z
    .string()
    .trim()
    .max(maxLen, `${label} must be ${maxLen} characters or fewer.`)
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null));
}

function validateHttpsUrl(
  maxLen: number,
  label: string,
  allowedHosts?: Set<string>,
  hostHint?: string
) {
  return z
    .string()
    .trim()
    .max(maxLen, `${label} must be ${maxLen} characters or fewer.`)
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null))
    .superRefine((val, ctx) => {
      if (!val) return;
      let parsed: URL;
      try {
        parsed = new URL(val);
      } catch {
        ctx.addIssue({
          code: "custom",
          message: `Enter a valid ${label} starting with https://`,
        });
        return;
      }

      if (parsed.protocol !== "https:") {
        ctx.addIssue({
          code: "custom",
          message: `${label} must start with https://`,
        });
        return;
      }

      if (allowedHosts && !allowedHosts.has(parsed.hostname.toLowerCase())) {
        ctx.addIssue({
          code: "custom",
          message: hostHint ?? `${label} uses an unsupported website link.`,
        });
      }
    });
}

export const dayTimingSchema = z.union([
  z.object({
    closed: z.literal(true),
  }),
  z
    .object({
      open: z
        .string()
        .trim()
        .regex(TIME_HHMM_REGEX, "Use 24-hour time (HH:MM)."),
      close: z
        .string()
        .trim()
        .regex(TIME_HHMM_REGEX, "Use 24-hour time (HH:MM)."),
    })
    .refine((d) => d.open !== d.close, {
      message: "Open and close times cannot be the same.",
    }),
]);

export const timingsSchema = z
  .object({
    mon: dayTimingSchema.optional(),
    tue: dayTimingSchema.optional(),
    wed: dayTimingSchema.optional(),
    thu: dayTimingSchema.optional(),
    fri: dayTimingSchema.optional(),
    sat: dayTimingSchema.optional(),
    sun: dayTimingSchema.optional(),
  })
  .default({});

export const featuresSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1, "Feature tag cannot be empty.")
      .max(
        FEATURE_MAX_LENGTH,
        `Each feature tag must be ${FEATURE_MAX_LENGTH} characters or fewer.`
      )
  )
  .max(FEATURE_MAX_COUNT, `You can add up to ${FEATURE_MAX_COUNT} feature tags.`)
  .superRefine((items, ctx) => {
    const seen = new Set<string>();
    for (const item of items) {
      const key = item.toLowerCase();
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          message: `Duplicate feature tag "${item}".`,
        });
        return;
      }
      seen.add(key);
    }
  });

export const restaurantPageSchema = z.object({
  // Basics
  tagline: nullableTrimmed(120, "Tagline"),
  about: nullableTrimmed(1500, "About text"),
  features: featuresSchema,

  // Contact (phone & address reuse exact Settings schemas!)
  phone: phoneSchema,
  address: addressSchema,
  whatsapp: z
    .string()
    .trim()
    .nullable()
    .transform((val) => {
      if (!val) return null;
      const cleaned = val.replace(/[\s+\-()]/g, "");
      return cleaned.length > 0 ? cleaned : null;
    })
    .refine(
      (val) => val === null || WHATSAPP_DIGITS_REGEX.test(val),
      "Enter 8 to 15 digits with country code (for example 919876543210)."
    ),
  map_url: validateHttpsUrl(500, "Google Maps link"),
  instagram_url: validateHttpsUrl(
    300,
    "Instagram link",
    INSTAGRAM_HOSTS,
    "Instagram link must be on instagram.com."
  ),
  facebook_url: validateHttpsUrl(
    300,
    "Facebook link",
    FACEBOOK_HOSTS,
    "Facebook link must be on facebook.com or fb.com."
  ),

  // Timings
  timings: timingsSchema,

  // Public menu & landing switches
  public_menu_enabled: z.boolean(),
  public_menu_show_prices: z.boolean(),
  public_menu_hide_unavailable: z.boolean(),
  landing_enabled: z.boolean(),

  // Bill details
  bill_prefix: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine(
      (v) => BILL_PREFIX_REGEX.test(v),
      "Bill prefix must be 1 to 6 capital letters or digits (A–Z, 0–9)."
    ),
  gstin: z
    .string()
    .trim()
    .nullable()
    .transform((val) => {
      if (!val) return null;
      const upper = val.toUpperCase();
      return upper.length > 0 ? upper : null;
    })
    .refine(
      (val) => val === null || GSTIN_REGEX.test(val),
      "Enter a valid 15-character GSTIN (for example 22AAAAA0000A1Z5)."
    ),
  fssai: z
    .string()
    .trim()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null))
    .refine(
      (val) => val === null || FSSAI_REGEX.test(val),
      "FSSAI number must be exactly 14 digits."
    ),
  tax_label: z.enum(["Tax", "GST"]),
  show_gst_split: z.boolean(),
  bill_footer: nullableTrimmed(120, "Bill footer message"),

  // Business day
  business_day_start: z
    .string()
    .trim()
    .transform((val) => (val.length >= 5 ? val.slice(0, 5) : val))
    .refine(
      (val) => TIME_HHMM_REGEX.test(val),
      "Enter a valid 24-hour time (for example 00:00 or 04:00)."
    ),
});

export type RestaurantPageFormInput = z.input<typeof restaurantPageSchema>;
export type RestaurantPageParsed = z.output<typeof restaurantPageSchema>;

export const galleryImageUrlSchema = z.object({
  image_url: z.string().trim().min(1, "Image URL is required.").max(1000),
});

export const galleryImageIdSchema = z.object({
  id: z.string().uuid("Invalid photo ID."),
});

/**
 * Formats a PostgreSQL time value ("04:00:00" or "04:00") as "HH:MM".
 */
export function normalizeDbTime(value: string | null | undefined): string {
  if (!value) return "00:00";
  const match = value.match(/^(\d{2}:\d{2})/);
  return match ? match[1] : "00:00";
}
