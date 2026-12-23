import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AdminOrderItem,
  AdminOrderWithItems,
  AdminPayment,
  AdminTableCardData,
  OrdersBoardData,
  OrdersFilter,
} from "@/types/adminOrders";

const IST_TIME_ZONE = "Asia/Kolkata";

const istDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: IST_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Returns the ISO timestamp for midnight (00:00:00 +05:30) of the current
 * calendar day in Asia/Kolkata.
 */
export function getKolkataStartOfTodayIso(now: Date = new Date()): string {
  const parts = istDateFormatter.formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return new Date(`${year}-${month}-${day}T00:00:00+05:30`).toISOString();
}

/**
 * Filter matching helper shared by FilterChips counts and OrdersBoard list.
 * - all: every open table card
 * - unpaid: payment_status is unpaid or part_paid (or pending UPI claim? Prompt says unpaid or part_paid)
 * - preparing: card has at least one order in pending_approval, new, or preparing
 * - served: no orders in pending_approval, new, or preparing AND at least one served order
 */
export function cardMatchesFilter(
  card: AdminTableCardData,
  filter: OrdersFilter
): boolean {
  if (filter === "all") return true;
  if (filter === "unpaid") {
    return (
      card.summary.payment_status === "unpaid" ||
      card.summary.payment_status === "part_paid"
    );
  }
  const hasActiveKitchenOrder = card.orders.some(
    (o) =>
      o.status === "pending_approval" ||
      o.status === "new" ||
      o.status === "preparing"
  );
  if (filter === "preparing") {
    return hasActiveKitchenOrder;
  }
  const hasServedOrder = card.orders.some((o) => o.status === "served");
  return !hasActiveKitchenOrder && hasServedOrder;
}

/**
 * Loads the live admin orders board using separate RLS-scoped queries
 * (avoids composite-FK embedding ambiguity in PostgREST).
 * Shared by both the Server Component and client realtime/poll refetches.
 */
export async function fetchOrdersBoard(
  supabase: SupabaseClient,
  restaurantId: string
): Promise<OrdersBoardData> {
  const todayStartIso = getKolkataStartOfTodayIso();

  const [sessionsRes, todayOrdersRes] = await Promise.all([
    supabase
      .from("table_sessions")
      .select("id, table_id, opened_at, customer_name, customer_phone")
      .eq("restaurant_id", restaurantId)
      .eq("status", "open")
      .order("opened_at", { ascending: false }),
    supabase
      .from("orders")
      .select("total_paise")
      .eq("restaurant_id", restaurantId)
      .gte("created_at", todayStartIso)
      .not("status", "in", "(cancelled,pending_approval)"),
  ]);

  if (sessionsRes.error) {
    throw new Error(`Sessions load failed: ${sessionsRes.error.message}`);
  }
  if (todayOrdersRes.error) {
    throw new Error(`Today totals load failed: ${todayOrdersRes.error.message}`);
  }

  const todayTotalPaise = (todayOrdersRes.data ?? []).reduce(
    (sum, row) => sum + Number(row.total_paise ?? 0),
    0
  );

  const openSessions = sessionsRes.data ?? [];
  if (openSessions.length === 0) {
    return {
      cards: [],
      summary: {
        activeTables: 0,
        unpaidAmountPaise: 0,
        todayTotalPaise,
      },
      fetchedAt: new Date().toISOString(),
    };
  }

  const sessionIds = openSessions.map((s) => s.id as string);
  const tableIds = Array.from(
    new Set(openSessions.map((s) => s.table_id as string))
  );

  const [tablesRes, ordersRes, paymentsRes, summariesRes] = await Promise.all([
    supabase
      .from("restaurant_tables")
      .select("id, label")
      .eq("restaurant_id", restaurantId)
      .in("id", tableIds),
    supabase
      .from("orders")
      .select(
        "id, session_id, order_no, status, note, subtotal_paise, tax_paise, service_paise, total_paise, created_at, updated_at"
      )
      .eq("restaurant_id", restaurantId)
      .in("session_id", sessionIds)
      .order("created_at", { ascending: true }),
    supabase
      .from("payments")
      .select(
        "id, session_id, amount_paise, method, status, confirmed_at, created_at"
      )
      .eq("restaurant_id", restaurantId)
      .in("session_id", sessionIds)
      .order("created_at", { ascending: true }),
    supabase
      .from("session_summary")
      .select(
        "session_id, bill_paise, paid_paise, balance_paise, payment_status, has_pending_payment"
      )
      .eq("restaurant_id", restaurantId)
      .in("session_id", sessionIds),
  ]);

  if (tablesRes.error) {
    throw new Error(`Tables load failed: ${tablesRes.error.message}`);
  }
  if (ordersRes.error) {
    throw new Error(`Orders load failed: ${ordersRes.error.message}`);
  }
  if (paymentsRes.error) {
    throw new Error(`Payments load failed: ${paymentsRes.error.message}`);
  }
  if (summariesRes.error) {
    throw new Error(`Session summary load failed: ${summariesRes.error.message}`);
  }

  const orders = ordersRes.data ?? [];
  const orderIds = orders.map((o) => o.id as string);

  let orderItems: AdminOrderItem[] = [];
  if (orderIds.length > 0) {
    const itemsRes = await supabase
      .from("order_items")
      .select("id, order_id, name_snapshot, unit_price_paise, quantity, note")
      .in("order_id", orderIds)
      .order("created_at", { ascending: true });

    if (itemsRes.error) {
      throw new Error(`Order items load failed: ${itemsRes.error.message}`);
    }
    orderItems = (itemsRes.data ?? []) as AdminOrderItem[];
  }

  // Group lookups in memory
  const tableLabelMap = new Map<string, string>();
  for (const t of tablesRes.data ?? []) {
    tableLabelMap.set(t.id as string, t.label as string);
  }

  const itemsByOrder = new Map<string, AdminOrderItem[]>();
  for (const item of orderItems) {
    const list = itemsByOrder.get(item.order_id) ?? [];
    list.push(item);
    itemsByOrder.set(item.order_id, list);
  }

  const ordersBySession = new Map<string, AdminOrderWithItems[]>();
  for (const order of orders) {
    const sessionId = order.session_id as string;
    const withItems: AdminOrderWithItems = {
      id: order.id as string,
      session_id: sessionId,
      order_no: Number(order.order_no),
      status: order.status as AdminOrderWithItems["status"],
      note: (order.note as string | null) ?? null,
      subtotal_paise: Number(order.subtotal_paise),
      tax_paise: Number(order.tax_paise),
      service_paise: Number(order.service_paise),
      total_paise: Number(order.total_paise),
      created_at: order.created_at as string,
      updated_at: order.updated_at as string,
      items: itemsByOrder.get(order.id as string) ?? [],
    };
    const list = ordersBySession.get(sessionId) ?? [];
    list.push(withItems);
    ordersBySession.set(sessionId, list);
  }

  const paymentsBySession = new Map<string, AdminPayment[]>();
  for (const p of paymentsRes.data ?? []) {
    const sessionId = p.session_id as string;
    const payment: AdminPayment = {
      id: p.id as string,
      session_id: sessionId,
      amount_paise: Number(p.amount_paise),
      method: p.method as AdminPayment["method"],
      status: p.status as AdminPayment["status"],
      confirmed_at: (p.confirmed_at as string | null) ?? null,
      created_at: p.created_at as string,
    };
    const list = paymentsBySession.get(sessionId) ?? [];
    list.push(payment);
    paymentsBySession.set(sessionId, list);
  }

  const summaryBySession = new Map<
    string,
    AdminTableCardData["summary"]
  >();
  for (const s of summariesRes.data ?? []) {
    summaryBySession.set(s.session_id as string, {
      bill_paise: Number(s.bill_paise),
      paid_paise: Number(s.paid_paise),
      balance_paise: Number(s.balance_paise),
      payment_status: s.payment_status as AdminTableCardData["summary"]["payment_status"],
      has_pending_payment: Boolean(s.has_pending_payment),
    });
  }

  const cards: AdminTableCardData[] = openSessions.map((s) => {
    const sessionId = s.id as string;
    const sessionOrders = ordersBySession.get(sessionId) ?? [];
    const sessionPayments = paymentsBySession.get(sessionId) ?? [];
    const pendingPayments = sessionPayments.filter(
      (p) => p.status === "pending"
    );
    const summary = summaryBySession.get(sessionId) ?? {
      bill_paise: 0,
      paid_paise: 0,
      balance_paise: 0,
      payment_status: "unpaid" as const,
      has_pending_payment: pendingPayments.length > 0,
    };

    const hasPendingApproval = sessionOrders.some(
      (o) => o.status === "pending_approval"
    );
    const hasNewOrder = sessionOrders.some((o) => o.status === "new");
    const needsAttention =
      hasPendingApproval || hasNewOrder || summary.has_pending_payment;

    let lastActivityAt = s.opened_at as string;
    for (const o of sessionOrders) {
      if (o.updated_at > lastActivityAt) lastActivityAt = o.updated_at;
      if (o.created_at > lastActivityAt) lastActivityAt = o.created_at;
    }
    for (const p of sessionPayments) {
      if (p.created_at > lastActivityAt) lastActivityAt = p.created_at;
    }

    return {
      session: {
        id: sessionId,
        table_id: s.table_id as string,
        opened_at: s.opened_at as string,
        customer_name: (s.customer_name as string | null) ?? null,
        customer_phone: (s.customer_phone as string | null) ?? null,
      },
      tableLabel: tableLabelMap.get(s.table_id as string) ?? "Table",
      orders: sessionOrders,
      payments: sessionPayments,
      pendingPayments,
      summary,
      needsAttention,
      hasNewOrder,
      hasPendingApproval,
      lastActivityAt,
    };
  });

  // Sort: needs attention first, then most recent activity.
  cards.sort((a, b) => {
    if (a.needsAttention !== b.needsAttention) {
      return a.needsAttention ? -1 : 1;
    }
    return b.lastActivityAt.localeCompare(a.lastActivityAt);
  });

  const unpaidAmountPaise = cards.reduce(
    (sum, card) => sum + card.summary.balance_paise,
    0
  );

  return {
    cards,
    summary: {
      activeTables: cards.length,
      unpaidAmountPaise,
      todayTotalPaise,
    },
    fetchedAt: new Date().toISOString(),
  };
}
