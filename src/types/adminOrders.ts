import type {
  OrderItemRow,
  OrderRow,
  PaymentRow,
  SessionSummaryRow,
  TableSessionRow,
} from "@/types/database";

export type AdminOrderItem = Pick<
  OrderItemRow,
  "id" | "order_id" | "name_snapshot" | "unit_price_paise" | "quantity" | "note"
>;

export interface AdminOrderWithItems
  extends Pick<
    OrderRow,
    | "id"
    | "session_id"
    | "order_no"
    | "status"
    | "note"
    | "subtotal_paise"
    | "tax_paise"
    | "service_paise"
    | "total_paise"
    | "created_at"
    | "updated_at"
  > {
  items: AdminOrderItem[];
}

export type AdminPayment = Pick<
  PaymentRow,
  "id" | "session_id" | "amount_paise" | "method" | "status" | "confirmed_at" | "created_at"
>;

export interface AdminTableCardData {
  session: Pick<
    TableSessionRow,
    "id" | "table_id" | "opened_at" | "customer_name" | "customer_phone"
  >;
  tableLabel: string;
  orders: AdminOrderWithItems[];
  payments: AdminPayment[];
  pendingPayments: AdminPayment[];
  summary: Pick<
    SessionSummaryRow,
    | "bill_paise"
    | "paid_paise"
    | "balance_paise"
    | "payment_status"
    | "has_pending_payment"
  >;
  needsAttention: boolean;
  hasNewOrder: boolean;
  hasPendingApproval: boolean;
  lastActivityAt: string;
}

export interface OrdersBoardSummary {
  activeTables: number;
  unpaidAmountPaise: number;
  todayTotalPaise: number;
}

export interface OrdersBoardData {
  cards: AdminTableCardData[];
  summary: OrdersBoardSummary;
  fetchedAt: string;
}

export type OrdersFilter = "all" | "unpaid" | "preparing" | "served";
