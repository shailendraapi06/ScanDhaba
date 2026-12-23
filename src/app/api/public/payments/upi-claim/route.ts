import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { upiClaimBodySchema } from "@/lib/validation/public";
import {
  enforceRateLimits,
  getClientIp,
  rateLimitedResponse,
} from "@/lib/rateLimit";
import { RATE_LIMITS } from "@/lib/rateLimitConfig";
import type { ClaimUpiPaymentResult } from "@/types/database";
import type {
  ClaimUpiResponse,
  PublicErrorCode,
  PublicErrorResponse,
} from "@/types/public";

const MAX_BODY_BYTES = 2 * 1024; // 2 KB
const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

function errorJson(code: PublicErrorCode, status: number) {
  const body: PublicErrorResponse = { error: code };
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

/**
 * POST /api/public/payments/upi-claim
 * Records a customer's "I have paid" claim for the full current balance via
 * public.claim_upi_payment() (server-only service-role client).
 * Never accepts any amount from the browser. Never logs the token.
 */
export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return errorJson("INVALID_REQUEST", 400);
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return errorJson("PAYLOAD_TOO_LARGE", 413);
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return errorJson("INVALID_REQUEST", 400);
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return errorJson("PAYLOAD_TOO_LARGE", 413);
  }

  let jsonBody: unknown;
  try {
    jsonBody = JSON.parse(rawText);
  } catch {
    return errorJson("INVALID_REQUEST", 400);
  }

  const parsed = upiClaimBodySchema.safeParse(jsonBody);
  const ip = getClientIp(request);

  if (!parsed.success) {
    const limitResult = await enforceRateLimits([
      { rule: RATE_LIMITS.upiClaimIp, value: ip },
    ]);
    if (!limitResult.allowed) {
      return rateLimitedResponse(limitResult.retryAfterSeconds);
    }
    return errorJson("INVALID_REQUEST", 400);
  }

  const { slug, t } = parsed.data;

  const limitResult = await enforceRateLimits([
    { rule: RATE_LIMITS.upiClaimToken, value: t },
    { rule: RATE_LIMITS.upiClaimIp, value: ip },
  ]);
  if (!limitResult.allowed) {
    return rateLimitedResponse(limitResult.retryAfterSeconds);
  }

  try {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase.rpc("claim_upi_payment", {
      p_slug: slug,
      p_token: t,
    });

    if (error) {
      const msg = (error.message ?? "").trim();
      if (msg.includes("INVALID_TABLE")) {
        return errorJson("INVALID_TABLE", 404);
      }
      if (msg.includes("NO_OPEN_SESSION")) {
        return errorJson("NO_OPEN_SESSION", 409);
      }
      if (msg.includes("ONLINE_PAYMENT_DISABLED")) {
        return errorJson("ONLINE_PAYMENT_DISABLED", 409);
      }
      if (msg.includes("NOTHING_DUE")) {
        return errorJson("NOTHING_DUE", 409);
      }
      if (msg.includes("TOO_MANY_CLAIMS")) {
        return errorJson("TOO_MANY_CLAIMS", 429);
      }

      console.error("claim_upi_payment RPC failed:", error.code ?? "UNKNOWN");
      return errorJson("SERVER_ERROR", 500);
    }

    const result = data as ClaimUpiPaymentResult | null;
    if (!result || typeof result.amount_paise !== "number") {
      console.error("claim_upi_payment returned unexpected payload");
      return errorJson("SERVER_ERROR", 500);
    }

    const response: ClaimUpiResponse = {
      already_pending: Boolean(result.already_pending),
      amount_paise: Number(result.amount_paise),
    };

    return NextResponse.json(response, {
      status: 200,
      headers: NO_STORE_HEADERS,
    });
  } catch {
    console.error("Unexpected error in POST /api/public/payments/upi-claim");
    return errorJson("SERVER_ERROR", 500);
  }
}
