export interface ComputePricingInput {
  subtotalPaise: number;
  taxEnabled: boolean;
  taxPercent: number | string;
  pricesIncludeTax: boolean;
  serviceChargePercent: number | string;
}

export interface ComputePricingResult {
  subtotalPaise: number;
  servicePaise: number;
  taxPaise: number;
  totalPaise: number;
  taxIsIncluded: boolean;
}

function toHundredthsOfPercent(raw: number | string): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(10000, Math.round(num * 100));
}

function mulDivRoundHalfUp(a: number, b: number, denom: number): number {
  if (a <= 0 || b <= 0 || denom <= 0) return 0;
  const two = BigInt(2);
  const numer = BigInt(a) * BigInt(b);
  const d = BigInt(denom);
  // Exact round-half-up: floor((2 * numer + denom) / (2 * denom))
  return Number((two * numer + d) / (two * d));
}

/**
 * Pure integer-paise pricing PREVIEW matching public.place_order() round-half-up math.
 * Always informational — the server/database value returned by place_order is final.
 *
 * Worked examples:
 * - subtotal 35000 (₹350), tax 5% not included, service 0%:
 *     servicePaise = 0, taxPaise = 1750 (₹17.50), totalPaise = 36750 (₹367.50)
 * - subtotal 10000 (₹100), tax 5% included, service 0%:
 *     servicePaise = 0, taxPaise = 476 (₹4.76 info), totalPaise = 10000 (₹100)
 * - subtotal 45000 (₹450), tax 5% not included, service 10%:
 *     servicePaise = 4500 (₹45), taxPaise = 2250 (₹22.50), totalPaise = 51750 (₹517.50)
 * - subtotal 10000 (₹100), tax disabled, service 0%:
 *     servicePaise = 0, taxPaise = 0, totalPaise = 10000 (₹100)
 */
export function computePricing(
  input: ComputePricingInput
): ComputePricingResult {
  const subtotalPaise = Math.max(0, Math.round(input.subtotalPaise));
  const serviceH = toHundredthsOfPercent(input.serviceChargePercent);
  const taxH = toHundredthsOfPercent(input.taxPercent);

  const servicePaise = mulDivRoundHalfUp(subtotalPaise, serviceH, 10000);

  if (!input.taxEnabled || taxH === 0) {
    return {
      subtotalPaise,
      servicePaise,
      taxPaise: 0,
      totalPaise: subtotalPaise + servicePaise,
      taxIsIncluded: false,
    };
  }

  if (input.pricesIncludeTax) {
    const taxPaise = mulDivRoundHalfUp(subtotalPaise, taxH, 10000 + taxH);
    return {
      subtotalPaise,
      servicePaise,
      taxPaise,
      totalPaise: subtotalPaise + servicePaise,
      taxIsIncluded: true,
    };
  }

  const taxPaise = mulDivRoundHalfUp(subtotalPaise, taxH, 10000);
  return {
    subtotalPaise,
    servicePaise,
    taxPaise,
    totalPaise: subtotalPaise + taxPaise + servicePaise,
    taxIsIncluded: false,
  };
}
