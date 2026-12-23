import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import {
  CART_MAX_QTY,
  placeOrderBodySchema,
} from "@/lib/validation/public";
import {
  enforceRateLimits,
  getClientIp,
  rateLimitedResponse,
} from "@/lib/rateLimit";
import { RATE_LIMITS } from "@/lib/rateLimitConfig";
import type { PlaceOrderResult } from "@/types/database";
import type {
  PlaceOrderResponse,
  PublicErrorCode,
  PublicErrorResponse,
  PublicSessionSummary,
} from "@/types/public";

const MAX_BODY_BYTES = 20 * 1024; // 20 KB
const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

function errorJson(
  code: PublicErrorCode,
  status: number,
  extra?: Pick<PublicErrorResponse, "item_ids">
) {
  const body: PublicErrorResponse = extra ? { error: code, ...extra } : { error: code };
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

function parseUnavailableIds(detail: unknown): string[] {
  if (typeof detail !== "string" || detail.trim().length === 0) {
    return [];
  }
  try {
    const parsed = JSON.parse(detail) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((val): val is string => typeof val === "string");
  } catch {
    return [];
  }
}

/**
 * POST /api/public/orders
 * Validates input, checks rate limits, merges duplicate menu_item_id lines, executes
 * public.place_order() atomically using the server-only service-role client, and returns
 * the created order summary plus session billing summary (never returning internal IDs or secrets).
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

  const parsed = placeOrderBodySchema.safeParse(jsonBody);
  const ip = getClientIp(request);

  if (!parsed.success) {
    const limitResult = await enforceRateLimits([
      { rule: RATE_LIMITS.ordersIp, value: ip },
    ]);
    if (!limitResult.allowed) {
      return rateLimitedResponse(limitResult.retryAfterSeconds);
    }
    return errorJson("INVALID_REQUEST", 400);
  }

  const { slug, t, items, note, customer_name, customer_phone } = parsed.data;

  const limitResult = await enforceRateLimits([
    { rule: RATE_LIMITS.ordersToken, value: t },
    { rule: RATE_LIMITS.ordersIp, value: ip },
  ]);
  if (!limitResult.allowed) {
    return rateLimitedResponse(limitResult.retryAfterSeconds);
  }

  // Merge duplicate menu_item_id lines server-side (sum quantity, keep first non-empty note).
  const mergedMap = new Map<
    string,
    { menu_item_id: string; quantity: number; note: string | null }
  >();
  for (const line of items) {
    const existing = mergedMap.get(line.menu_item_id);
    if (existing) {
      const nextQty = existing.quantity + line.quantity;
      if (nextQty > CART_MAX_QTY) {
        return errorJson("INVALID_QUANTITY", 400);
      }
      existing.quantity = nextQty;
      if (!existing.note && line.note) {
        existing.note = line.note;
      }
    } else {
      mergedMap.set(line.menu_item_id, {
        menu_item_id: line.menu_item_id,
        quantity: line.quantity,
        note: line.note,
      });
    }
  }

  const mergedItems = Array.from(mergedMap.values());

  try {
    const supabase = createSupabaseServiceClient();

    const { data, error } = await supabase.rpc("place_order", {
      p_slug: slug,
      p_token: t,
      p_items: mergedItems,
      p_note: note,
      p_customer_name: customer_name,
      p_customer_phone: customer_phone,
    });

    if (error) {
      const message = (error.message ?? "").trim();

      if (message.includes("INVALID_TABLE")) {
        return errorJson("INVALID_TABLE", 404);
      }
      if (message.includes("ORDERING_PAUSED")) {
        return errorJson("ORDERING_PAUSED", 409);
      }
      if (message.includes("ITEM_UNAVAILABLE")) {
        const itemIds = parseUnavailableIds(error.details);
        return errorJson("ITEM_UNAVAILABLE", 409, { item_ids: itemIds });
      }
      if (message.includes("EMPTY_ORDER")) {
        return errorJson("EMPTY_ORDER", 400);
      }
      if (message.includes("TOO_MANY_LINES")) {
        return errorJson("TOO_MANY_LINES", 400);
      }
      if (message.includes("INVALID_QUANTITY")) {
        return errorJson("INVALID_QUANTITY", 400);
      }

      // Log unexpected DB errors without token or personal info.
      console.error("place_order RPC failed:", error.code ?? "UNKNOWN");
      return errorJson("SERVER_ERROR", 500);
    }

    const orderResult = data as PlaceOrderResult | null;
    if (!orderResult || !orderResult.session_id) {
      console.error("place_order returned empty payload");
      return errorJson("SERVER_ERROR", 500);
    }

    const { data: sessionRow, error: sessionErr } = await supabase
      .from("session_summary")
      .select("bill_paise, paid_paise, balance_paise, payment_status")
      .eq("session_id", orderResult.session_id)
      .maybeSingle();

    if (sessionErr) {
      console.error("session_summary lookup failed:", sessionErr.code ?? "UNKNOWN");
    }

    const session: PublicSessionSummary = sessionRow
      ? {
          bill_paise: Number(sessionRow.bill_paise),
          paid_paise: Number(sessionRow.paid_paise),
          balance_paise: Number(sessionRow.balance_paise),
          payment_status: sessionRow
            .payment_status as PublicSessionSummary["payment_status"],
        }
      : {
          bill_paise:
            orderResult.status === "pending_approval"
              ? 0
              : Number(orderResult.total_paise),
          paid_paise: 0,
          balance_paise:
            orderResult.status === "pending_approval"
              ? 0
              : Number(orderResult.total_paise),
          payment_status: "unpaid",
        };

    const responseBody: PlaceOrderResponse = {
      order_no: Number(orderResult.order_no),
      status: orderResult.status,
      subtotal_paise: Number(orderResult.subtotal_paise),
      tax_paise: Number(orderResult.tax_paise),
      service_paise: Number(orderResult.service_paise),
      total_paise: Number(orderResult.total_paise),
      session,
    };

    return NextResponse.json(responseBody, {
      status: 200,
      headers: NO_STORE_HEADERS,
    });
  } catch {
    console.error("Unexpected error in POST /api/public/orders");
    return errorJson("SERVER_ERROR", 500);
  }
}
