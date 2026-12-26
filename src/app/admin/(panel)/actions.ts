"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAdminContext } from "@/lib/admin/getAdminContext";
import {
  getAdminOrderErrorMessage,
  parseAdminOrderErrorCode,
} from "@/lib/admin/orderErrors";
import type {
  AdminCloseSessionResult,
  AdminOrderErrorCode,
  AdminRecordPaymentResult,
  AdminResolvePaymentResult,
  AdminSetOrderStatusResult,
} from "@/types/database";
import type {
  AdminBillDetail,
  AdminBillDetailRpcResponse,
} from "@/types/bill";

type ActionFailure = {
  ok: false;
  code: AdminOrderErrorCode;
  message: string;
};

type ActionResult<T> = { ok: true; data: T } | ActionFailure;

const setOrderStatusSchema = z.object({
  orderId: z.string().uuid(),
  newStatus: z.enum([
    "pending_approval",
    "new",
    "preparing",
    "served",
    "cancelled",
  ]),
  expectedUpdatedAt: z.string().datetime({ offset: true }).nullable().optional(),
});

const recordPaymentSchema = z.object({
  sessionId: z.string().uuid(),
  amountPaise: z.number().int().min(1).max(100000000),
  method: z.enum(["cash", "upi_counter"]),
});

const resolvePaymentSchema = z.object({
  paymentId: z.string().uuid(),
  action: z.enum(["confirm", "reject"]),
});

const closeSessionSchema = z.object({
  sessionId: z.string().uuid(),
  force: z.boolean().default(false),
  reason: z.string().trim().max(120).nullable().optional(),
});

const getBillDetailSchema = z.object({
  sessionId: z.string().uuid(),
});

function fail(code: AdminOrderErrorCode, customMessage?: string): ActionFailure {
  return {
    ok: false,
    code,
    message: customMessage ?? getAdminOrderErrorMessage(code),
  };
}

export async function setOrderStatusAction(input: {
  orderId: string;
  newStatus: "pending_approval" | "new" | "preparing" | "served" | "cancelled";
  expectedUpdatedAt?: string | null;
}): Promise<ActionResult<AdminSetOrderStatusResult>> {
  const parsed = setOrderStatusSchema.safeParse(input);
  if (!parsed.success) {
    return fail("INVALID_REQUEST");
  }

  const context = await getAdminContext();
  if (!context.restaurant) {
    return fail("FORBIDDEN");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_set_order_status", {
    p_order_id: parsed.data.orderId,
    p_new_status: parsed.data.newStatus,
    p_expected_updated_at: parsed.data.expectedUpdatedAt ?? null,
  });

  if (error) {
    const code = parseAdminOrderErrorCode(error.message);
    return fail(code);
  }

  revalidatePath("/admin");
  return { ok: true, data: data as AdminSetOrderStatusResult };
}

export async function recordPaymentAction(input: {
  sessionId: string;
  amountPaise: number;
  method: "cash" | "upi_counter";
}): Promise<ActionResult<AdminRecordPaymentResult>> {
  const parsed = recordPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return fail("INVALID_AMOUNT");
  }

  const context = await getAdminContext();
  if (!context.restaurant) {
    return fail("FORBIDDEN");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_record_payment", {
    p_session_id: parsed.data.sessionId,
    p_amount_paise: parsed.data.amountPaise,
    p_method: parsed.data.method,
  });

  if (error) {
    const code = parseAdminOrderErrorCode(error.message);
    return fail(code);
  }

  revalidatePath("/admin");
  return { ok: true, data: data as AdminRecordPaymentResult };
}

export async function resolvePaymentAction(input: {
  paymentId: string;
  action: "confirm" | "reject";
}): Promise<ActionResult<AdminResolvePaymentResult>> {
  const parsed = resolvePaymentSchema.safeParse(input);
  if (!parsed.success) {
    return fail("INVALID_REQUEST");
  }

  const context = await getAdminContext();
  if (!context.restaurant) {
    return fail("FORBIDDEN");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_resolve_payment", {
    p_payment_id: parsed.data.paymentId,
    p_action: parsed.data.action,
  });

  if (error) {
    const code = parseAdminOrderErrorCode(error.message);
    return fail(code);
  }

  revalidatePath("/admin");
  return { ok: true, data: data as AdminResolvePaymentResult };
}

export async function closeSessionAction(input: {
  sessionId: string;
  force?: boolean;
  reason?: string | null;
}): Promise<ActionResult<AdminCloseSessionResult>> {
  const parsed = closeSessionSchema.safeParse(input);
  if (!parsed.success) {
    return fail("INVALID_REQUEST");
  }

  const context = await getAdminContext();
  if (!context.restaurant) {
    return fail("FORBIDDEN");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_close_session", {
    p_session_id: parsed.data.sessionId,
    p_force: parsed.data.force,
    p_reason: parsed.data.reason ?? null,
  });

  if (error) {
    const code = parseAdminOrderErrorCode(error.message);
    return fail(code);
  }

  revalidatePath("/admin");
  return { ok: true, data: data as AdminCloseSessionResult };
}

export async function getBillDetail(
  sessionId: string
): Promise<ActionResult<AdminBillDetail>> {
  const parsed = getBillDetailSchema.safeParse({ sessionId });
  if (!parsed.success) {
    return fail("INVALID_REQUEST");
  }

  const context = await getAdminContext();
  if (!context.restaurant) {
    return fail("FORBIDDEN");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_bill_detail", {
    p_session_id: parsed.data.sessionId,
  });

  if (error) {
    const code = parseAdminOrderErrorCode(error.message);
    if (code === "FORBIDDEN") {
      return fail("FORBIDDEN", "You do not have permission to view this bill.");
    }
    if (code === "NOT_FOUND") {
      return fail("NOT_FOUND", "This bill could not be found. Please refresh.");
    }
    return fail(code, "Could not load the bill right now. Please try again.");
  }

  const raw = data as AdminBillDetailRpcResponse | null;
  if (!raw || !raw.bill || !raw.restaurant || !raw.totals) {
    return fail("UNKNOWN", "Could not load the bill right now. Please try again.");
  }

  const detail: AdminBillDetail = {
    session_id: raw.bill.session_id,
    label: raw.bill.label,
    status: raw.bill.status,
    opened_at: raw.bill.opened_at,
    closed_at: raw.bill.closed_at,
    table_label: raw.bill.table_label,
    restaurant: {
      name: raw.restaurant.name,
      address: raw.restaurant.address ?? null,
      phone: raw.restaurant.phone ?? null,
      logo_url: raw.restaurant.logo_url ?? null,
      gstin: raw.restaurant.gstin ?? null,
      fssai: raw.restaurant.fssai ?? null,
      bill_footer: raw.restaurant.bill_footer ?? null,
      tax_label: raw.restaurant.tax_label === "GST" ? "GST" : "Tax",
      show_gst_split: Boolean(raw.restaurant.show_gst_split),
      tax_enabled: Boolean(raw.restaurant.tax_enabled),
      tax_percent: Number(raw.restaurant.tax_percent ?? 0),
      prices_include_tax: Boolean(raw.restaurant.prices_include_tax),
    },
    lines: Array.isArray(raw.lines) ? raw.lines : [],
    orders: Array.isArray(raw.orders) ? raw.orders : [],
    totals: raw.totals,
    payments: Array.isArray(raw.payments) ? raw.payments : [],
  };

  return { ok: true, data: detail };
}
