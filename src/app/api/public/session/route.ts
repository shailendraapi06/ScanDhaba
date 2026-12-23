import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { resolvePublicTable } from "@/lib/public/resolveTable";
import { buildUpiPayLink } from "@/lib/payments/upiLink";
import { publicMenuQuerySchema } from "@/lib/validation/public";
import {
  enforceRateLimits,
  getClientIp,
  rateLimitedResponse,
} from "@/lib/rateLimit";
import { RATE_LIMITS } from "@/lib/rateLimitConfig";
import type { PaymentMethod } from "@/lib/status";
import type {
  PublicActiveSession,
  PublicErrorResponse,
  PublicPaymentClaimState,
  PublicSessionOrder,
  PublicSessionOrderItem,
  PublicSessionResponse,
  PublicUpiPayload,
} from "@/types/public";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
};

function invalidTableResponse() {
  const body: PublicErrorResponse = { error: "INVALID_TABLE" };
  return NextResponse.json(body, { status: 404, headers: NO_STORE_HEADERS });
}

/**
 * GET /api/public/session?slug=...&t=...
 * Returns the table's current open session, all orders in it, authoritative bill
 * summary, payment claim state, and (ONLY here when payable) the UPI pay link & upi_id.
 *
 * Never returns qr_token, restaurant_id, table_id, session_id, order IDs, payment IDs,
 * or individual payment amounts. Never logs the token.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const parsedQuery = publicMenuQuerySchema.safeParse({
    slug: searchParams.get("slug"),
    t: searchParams.get("t"),
  });

  const ip = getClientIp(request);
  const checks = parsedQuery.success
    ? [
        { rule: RATE_LIMITS.sessionToken, value: parsedQuery.data.t },
        { rule: RATE_LIMITS.sessionIp, value: ip },
      ]
    : [{ rule: RATE_LIMITS.sessionIp, value: ip }];

  const limitResult = await enforceRateLimits(checks);
  if (!limitResult.allowed) {
    return rateLimitedResponse(limitResult.retryAfterSeconds);
  }

  if (!parsedQuery.success) {
    return invalidTableResponse();
  }

  try {
    const supabase = createSupabaseServiceClient();
    const resolved = await resolvePublicTable(
      supabase,
      parsedQuery.data.slug,
      parsedQuery.data.t
    );

    if (!resolved) {
      return invalidTableResponse();
    }

    const { restaurant, table } = resolved;

    const [settingsRes, openSessionRes] = await Promise.all([
      supabase
        .from("restaurant_settings")
        .select(
          "accept_orders, online_payment_enabled, counter_payment_enabled, upi_id"
        )
        .eq("restaurant_id", restaurant.id)
        .maybeSingle(),
      supabase
        .from("table_sessions")
        .select("id, opened_at")
        .eq("restaurant_id", restaurant.id)
        .eq("table_id", table.id)
        .eq("status", "open")
        .maybeSingle(),
    ]);

    if (settingsRes.error || openSessionRes.error) {
      console.error("Public session lookup error");
      return NextResponse.json(
        { error: "SERVER_ERROR" } satisfies PublicErrorResponse,
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const settings = settingsRes.data
      ? {
          accept_orders: Boolean(settingsRes.data.accept_orders),
          online_payment_enabled: Boolean(
            settingsRes.data.online_payment_enabled
          ),
          counter_payment_enabled: Boolean(
            settingsRes.data.counter_payment_enabled
          ),
        }
      : {
          accept_orders: true,
          online_payment_enabled: false,
          counter_payment_enabled: true,
        };

    const rawUpiId = (settingsRes.data?.upi_id as string | null)?.trim() ?? "";

    if (!openSessionRes.data) {
      const emptyPayload: PublicSessionResponse = {
        restaurant: { name: restaurant.name },
        table: { label: table.label },
        settings,
        session: null,
        upi: null,
      };
      return NextResponse.json(emptyPayload, {
        status: 200,
        headers: NO_STORE_HEADERS,
      });
    }

    const sessionId = openSessionRes.data.id as string;

    const [ordersRes, summaryRes, paymentsRes] = await Promise.all([
      supabase
        .from("orders")
        .select(
          "id, order_no, status, note, subtotal_paise, tax_paise, service_paise, total_paise, created_at"
        )
        .eq("restaurant_id", restaurant.id)
        .eq("session_id", sessionId)
        .order("created_at", { ascending: true }),
      supabase
        .from("session_summary")
        .select("bill_paise, paid_paise, balance_paise, payment_status")
        .eq("session_id", sessionId)
        .maybeSingle(),
      supabase
        .from("payments")
        .select("method, status, created_at")
        .eq("restaurant_id", restaurant.id)
        .eq("session_id", sessionId)
        .order("created_at", { ascending: false }),
    ]);

    if (ordersRes.error || summaryRes.error || paymentsRes.error) {
      console.error("Public session details load error");
      return NextResponse.json(
        { error: "SERVER_ERROR" } satisfies PublicErrorResponse,
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const orderRows = ordersRes.data ?? [];
    const orderIds = orderRows.map((o) => o.id as string);

    const itemsByOrder = new Map<string, PublicSessionOrderItem[]>();
    if (orderIds.length > 0) {
      const itemsRes = await supabase
        .from("order_items")
        .select("order_id, name_snapshot, quantity, unit_price_paise, note")
        .in("order_id", orderIds)
        .order("created_at", { ascending: true });

      if (itemsRes.error) {
        console.error("Public session order items error");
        return NextResponse.json(
          { error: "SERVER_ERROR" } satisfies PublicErrorResponse,
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      for (const item of itemsRes.data ?? []) {
        const orderId = item.order_id as string;
        const list = itemsByOrder.get(orderId) ?? [];
        list.push({
          name: item.name_snapshot as string,
          quantity: Number(item.quantity),
          unit_price_paise: Number(item.unit_price_paise),
          note: (item.note as string | null) ?? null,
        });
        itemsByOrder.set(orderId, list);
      }
    }

    const orders: PublicSessionOrder[] = orderRows.map((row) => ({
      order_no: Number(row.order_no),
      status: row.status as PublicSessionOrder["status"],
      created_at: row.created_at as string,
      note: (row.note as string | null) ?? null,
      items: itemsByOrder.get(row.id as string) ?? [],
      subtotal_paise: Number(row.subtotal_paise),
      tax_paise: Number(row.tax_paise),
      service_paise: Number(row.service_paise),
      total_paise: Number(row.total_paise),
    }));

    const billPaise = Number(summaryRes.data?.bill_paise ?? 0);
    const paidPaise = Number(summaryRes.data?.paid_paise ?? 0);
    const balancePaise = Number(summaryRes.data?.balance_paise ?? 0);
    const paymentStatus = (summaryRes.data?.payment_status ??
      "unpaid") as PublicActiveSession["payment_status"];

    const paymentRows = paymentsRes.data ?? [];

    // Distinct methods of confirmed payments.
    const paidMethodSet = new Set<PaymentMethod>();
    for (const p of paymentRows) {
      if (p.status === "confirmed") {
        paidMethodSet.add(p.method as PaymentMethod);
      }
    }

    // payment_claim: 'pending' if any pending upi_online; else 'rejected' if the
    // newest upi_online payment is rejected and balance > 0; else 'none'.
    const upiOnlinePayments = paymentRows.filter(
      (p) => p.method === "upi_online"
    );
    let paymentClaim: PublicPaymentClaimState = "none";
    if (upiOnlinePayments.some((p) => p.status === "pending")) {
      paymentClaim = "pending";
    } else if (
      balancePaise > 0 &&
      upiOnlinePayments.length > 0 &&
      upiOnlinePayments[0].status === "rejected"
    ) {
      paymentClaim = "rejected";
    }

    const upi: PublicUpiPayload | null =
      settings.online_payment_enabled && rawUpiId.length > 0 && balancePaise > 0
        ? {
            upi_id: rawUpiId,
            link: buildUpiPayLink({
              upiId: rawUpiId,
              restaurantName: restaurant.name,
              amountPaise: balancePaise,
              note: table.label,
            }),
          }
        : null;

    const payload: PublicSessionResponse = {
      restaurant: { name: restaurant.name },
      table: { label: table.label },
      settings,
      session: {
        opened_at: openSessionRes.data.opened_at as string,
        orders,
        bill_paise: billPaise,
        paid_paise: paidPaise,
        balance_paise: balancePaise,
        payment_status: paymentStatus,
        payment_claim: paymentClaim,
        paid_methods: Array.from(paidMethodSet),
      },
      upi,
    };

    return NextResponse.json(payload, {
      status: 200,
      headers: NO_STORE_HEADERS,
    });
  } catch {
    console.error("Unexpected public session error");
    return NextResponse.json(
      { error: "SERVER_ERROR" } satisfies PublicErrorResponse,
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
