import type { RestaurantTableRow } from "@/types/database";

const naturalCollator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
});

/**
 * Compares two labels in natural order (so "Table 2" comes before "Table 10").
 */
export function compareLabelsNatural(a: string, b: string): number {
  return naturalCollator.compare(a, b);
}

/**
 * Sorts tables by sort_order ascending, then natural order of label.
 */
export function sortTablesNaturally<
  T extends Pick<RestaurantTableRow, "sort_order" | "label">
>(tables: T[]): T[] {
  return [...tables].sort((a, b) => {
    if (a.sort_order !== b.sort_order) {
      return a.sort_order - b.sort_order;
    }
    return compareLabelsNatural(a.label, b.label);
  });
}

/**
 * Extracts the numeric suffix from labels shaped like "Table 5" (case-insensitive).
 * Returns null if the label does not follow the "Table N" pattern.
 */
export function extractTableNumber(label: string): number | null {
  const match = /^table\s+(\d+)$/i.exec(label.trim());
  if (!match) return null;
  const num = Number.parseInt(match[1], 10);
  return Number.isFinite(num) && num > 0 ? num : null;
}
