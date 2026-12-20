const inrWholeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Format an integer paise amount as INR using en-IN grouping (e.g. 18000 -> "₹180", 18050 -> "₹180.50").
 * Omits decimals when the amount is a whole rupee.
 */
export function formatPaise(paise: number): string {
  if (!Number.isFinite(paise)) {
    throw new Error(`Invalid paise value: ${paise}`);
  }
  const roundedPaise = Math.round(paise);
  const rupees = roundedPaise / 100;
  return roundedPaise % 100 === 0
    ? inrWholeFormatter.format(rupees)
    : inrDecimalFormatter.format(rupees);
}

/**
 * Convert a rupee amount (e.g. 180.5) to integer paise (e.g. 18050) using round-half-up.
 */
export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) {
    throw new Error(`Invalid rupee value: ${rupees}`);
  }
  // Avoid floating-point edge cases like 1.005 * 100 = 100.49999999999999
  const sign = rupees < 0 ? -1 : 1;
  return sign * Math.floor(Math.abs(rupees) * 100 + 0.5 + 1e-9);
}
