import type {
  ClaimUpiResponse,
  PublicErrorCode,
  PublicErrorResponse,
} from "@/types/public";

export type ClaimUpiOutcome =
  | { ok: true; data: ClaimUpiResponse }
  | { ok: false; code: PublicErrorCode; status: number }
  | { ok: false; code: "NETWORK_ERROR"; status: 0 };

/**
 * Calls POST /api/public/payments/upi-claim (never sends an amount from the browser).
 */
export async function submitUpiClaim(
  slug: string,
  token: string
): Promise<ClaimUpiOutcome> {
  try {
    const response = await fetch("/api/public/payments/upi-claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, t: token }),
      cache: "no-store",
    });

    let body: Partial<ClaimUpiResponse & PublicErrorResponse> | null = null;
    try {
      body = (await response.json()) as Partial<
        ClaimUpiResponse & PublicErrorResponse
      >;
    } catch {
      body = null;
    }

    if (response.ok && body && typeof body.amount_paise === "number") {
      return {
        ok: true,
        data: {
          already_pending: Boolean(body.already_pending),
          amount_paise: Number(body.amount_paise),
        },
      };
    }

    return {
      ok: false,
      code: body?.error ?? "SERVER_ERROR",
      status: response.status,
    };
  } catch {
    return {
      ok: false,
      code: "NETWORK_ERROR",
      status: 0,
    };
  }
}
