import type {
  PlaceOrderRequest,
  PlaceOrderResponse,
  PublicErrorCode,
  PublicErrorResponse,
} from "@/types/public";

export type PlaceOrderOutcome =
  | { ok: true; data: PlaceOrderResponse }
  | {
      ok: false;
      kind: "api_error";
      code: PublicErrorCode;
      status: number;
      itemIds: string[];
    }
  | {
      ok: false;
      kind: "network_error";
    };

const REQUEST_TIMEOUT_MS = 15000;

/**
 * Calls POST /api/public/orders with a timeout.
 * Never retries automatically — a timeout or network error has an unknown outcome.
 */
export async function submitPublicOrder(
  payload: PlaceOrderRequest
): Promise<PlaceOrderOutcome> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch("/api/public/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: controller.signal,
    });

    let body: Partial<PlaceOrderResponse & PublicErrorResponse> | null = null;
    try {
      body = (await response.json()) as Partial<
        PlaceOrderResponse & PublicErrorResponse
      >;
    } catch {
      body = null;
    }

    if (response.ok && body && typeof body.order_no === "number") {
      return { ok: true, data: body as PlaceOrderResponse };
    }

    const code: PublicErrorCode = body?.error ?? "SERVER_ERROR";
    const itemIds = Array.isArray(body?.item_ids)
      ? body.item_ids.filter((id): id is string => typeof id === "string")
      : [];

    return {
      ok: false,
      kind: "api_error",
      code,
      status: response.status,
      itemIds,
    };
  } catch {
    return {
      ok: false,
      kind: "network_error",
    };
  } finally {
    window.clearTimeout(timer);
  }
}
