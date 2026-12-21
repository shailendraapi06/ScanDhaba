import { z } from "zod";
import { rupeesToPaise } from "@/lib/money";

export const MAX_ITEM_PRICE_RUPEES = 100000;

function hasAtMostTwoDecimals(value: number): boolean {
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

/**
 * Validates a rupee amount typed by the admin (0 to 100000, max 2 decimals).
 * Accepts a number or string input, trims strings, and rejects blank/NaN values.
 */
export const rupeesInputSchema = z
  .union([z.string(), z.number()])
  .transform((val, ctx) => {
    const raw = typeof val === "number" ? String(val) : val.trim();
    if (raw === "") {
      ctx.addIssue({ code: "custom", message: "Price is required." });
      return z.NEVER;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
      const asNum = Number(raw);
      if (Number.isFinite(asNum) && asNum < 0) {
        ctx.addIssue({
          code: "custom",
          message: "Price cannot be negative.",
        });
        return z.NEVER;
      }
      if (Number.isFinite(asNum) && !hasAtMostTwoDecimals(asNum)) {
        ctx.addIssue({
          code: "custom",
          message: "Use up to 2 decimal places (for example: 180.50).",
        });
        return z.NEVER;
      }
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid price in rupees.",
      });
      return z.NEVER;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid price in rupees.",
      });
      return z.NEVER;
    }
    return parsed;
  })
  .refine((val) => val >= 0, "Price cannot be negative.")
  .refine(
    (val) => val <= MAX_ITEM_PRICE_RUPEES,
    "Price must be ₹1,00,000 or less."
  )
  .refine(
    hasAtMostTwoDecimals,
    "Use up to 2 decimal places (for example: 180.50)."
  )
  .transform((rupees) => rupeesToPaise(rupees));

const uuidSchema = z.string().uuid("Invalid selection. Please refresh and try again.");

const imageUrlSchema = z
  .string()
  .trim()
  .max(500, "Image URL is too long.")
  .nullable()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Image URL is invalid." }
  );

export const menuItemSchema = z.object({
  id: uuidSchema.optional(),
  name: z
    .string()
    .trim()
    .min(1, "Dish name is required.")
    .max(80, "Dish name must be 80 characters or fewer."),
  category_id: uuidSchema,
  price: rupeesInputSchema,
  description: z
    .string()
    .trim()
    .max(200, "Description must be 200 characters or fewer.")
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  image_url: imageUrlSchema,
  is_veg: z.boolean().default(true),
  is_popular: z.boolean().default(false),
  is_available: z.boolean().default(true),
});

export type MenuItemFormInput = z.input<typeof menuItemSchema>;

export const updateItemPriceSchema = z.object({
  id: uuidSchema,
  price: rupeesInputSchema,
});

export const updateItemStockSchema = z.object({
  id: uuidSchema,
  is_available: z.boolean(),
});

export const deleteItemSchema = z.object({
  id: uuidSchema,
});

export const categoryNameSchema = z
  .string()
  .trim()
  .min(1, "Category name is required.")
  .max(40, "Category name must be 40 characters or fewer.");

export const createCategorySchema = z.object({
  name: categoryNameSchema,
});

export const renameCategorySchema = z.object({
  id: uuidSchema,
  name: categoryNameSchema,
});

export const reorderCategoriesSchema = z.object({
  orderedIds: z.array(uuidSchema).min(1, "No categories to reorder."),
});

export const deleteCategorySchema = z.object({
  id: uuidSchema,
});
