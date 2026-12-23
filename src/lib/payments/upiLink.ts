/**
 * Builds an NPCI-compatible UPI payment deep link on the server.
 * Format: upi://pay?pa={upi_id}&pn={name}&am={rupees 2 dec}&cu=INR&tn={ascii note}
 * Every parameter value is passed through encodeURIComponent.
 *
 * Amount MUST come strictly from the server database balance_paise.
 */
export function buildUpiPayLink(input: {
  upiId: string;
  restaurantName: string;
  amountPaise: number;
  note: string;
}): string {
  const pa = input.upiId.trim();
  const pn = input.restaurantName.trim().slice(0, 40) || "Restaurant";
  const amount = Math.max(0, Math.round(input.amountPaise));
  const am = (amount / 100).toFixed(2);

  // Plain ASCII only (letters, digits, spaces, basic punctuation), max 30 chars.
  const tn =
    input.note
      .replace(/[^\x20-\x7E]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 30) || "Bill payment";

  return (
    `upi://pay?pa=${encodeURIComponent(pa)}` +
    `&pn=${encodeURIComponent(pn)}` +
    `&am=${encodeURIComponent(am)}` +
    `&cu=INR` +
    `&tn=${encodeURIComponent(tn)}`
  );
}
