export const ORDER_STATUS = {
  PENDING_APPROVAL: "pending_approval",
  NEW: "new",
  PREPARING: "preparing",
  SERVED: "served",
  CANCELLED: "cancelled",
} as const;

export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const SESSION_STATUS = {
  OPEN: "open",
  CLOSED: "closed",
} as const;

export type SessionStatus = (typeof SESSION_STATUS)[keyof typeof SESSION_STATUS];

export const PAYMENT_STATUS = {
  PENDING: "pending",
  CONFIRMED: "confirmed",
  REJECTED: "rejected",
} as const;

export type PaymentStatus = (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

export const PAYMENT_METHOD = {
  CASH: "cash",
  UPI_COUNTER: "upi_counter",
  UPI_ONLINE: "upi_online",
} as const;

export type PaymentMethod = (typeof PAYMENT_METHOD)[keyof typeof PAYMENT_METHOD];

export const PAYMENT_STATE = {
  UNPAID: "unpaid",
  PART_PAID: "part_paid",
  PAID: "paid",
} as const;

export type PaymentState = (typeof PAYMENT_STATE)[keyof typeof PAYMENT_STATE];
