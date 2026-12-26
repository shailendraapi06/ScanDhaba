"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAdminContext } from "@/lib/admin/getAdminContext";
import {
  generateTablesSchema,
  renameTableSchema,
  tableIdSchema,
} from "@/lib/validation/tables";
import {
  extractTableNumber,
  sortTablesNaturally,
} from "@/lib/qr/naturalSort";
import type { RestaurantTableRow } from "@/types/database";

export interface TableWithStatus extends RestaurantTableRow {
  hasOpenSession: boolean;
  hasSessionHistory: boolean;
}

type ActionError = {
  ok: false;
  error: string;
};

export type GenerateTablesResult =
  | {
      ok: true;
      added: number;
      reactivated: number;
      activeCount: number;
      message: string;
    }
  | ActionError;

export type AddTableResult =
  | { ok: true; table: TableWithStatus; message: string }
  | ActionError;

export type RenameTableResult =
  | { ok: true; id: string; label: string }
  | ActionError;

export type RegenerateQrResult =
  | { ok: true; id: string; qr_token: string }
  | ActionError;

export type RemoveTableResult =
  | { ok: true; id: string; deactivated: boolean; message: string }
  | ActionError;

async function getAuthedRestaurant() {
  const context = await getAdminContext();
  if (!context.restaurant) {
    return {
      ok: false as const,
      error: "No restaurant is linked to this account.",
    };
  }
  const supabase = await createSupabaseServerClient();
  return {
    ok: true as const,
    restaurantId: context.restaurant.id,
    supabase,
  };
}

function mapDbError(
  error: { code?: string },
  fallback: string
): string {
  if (error.code === "42501") {
    return "You do not have permission to manage tables.";
  }
  return fallback;
}

/**
 * Ensures tables labelled "Table 1" .. "Table N" exist for this restaurant.
 * - Matches existing labels case-insensitively across ALL rows (active & inactive).
 * - Reactivates matching inactive rows instead of inserting duplicates.
 * - Never deletes or deactivates existing tables when N < current count.
 */
export async function generateTablesAction(input: {
  count: number;
}): Promise<GenerateTablesResult> {
  const parsed = generateTablesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Enter a valid table count.",
    };
  }

  const auth = await getAuthedRestaurant();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;
  const targetCount = parsed.data.count;

  const { data: existingData, error: loadError } = await supabase
    .from("restaurant_tables")
    .select("id, restaurant_id, label, sort_order, is_active")
    .eq("restaurant_id", restaurantId);

  if (loadError) {
    console.error("Failed to load tables:", loadError.message);
    return {
      ok: false,
      error: mapDbError(loadError, "Could not load your tables. Please try again."),
    };
  }

  const existing = existingData ?? [];
  const byLowerLabel = new Map<
    string,
    { id: string; label: string; sort_order: number; is_active: boolean }
  >();
  for (const row of existing) {
    byLowerLabel.set(row.label.trim().toLowerCase(), row);
  }

  const toReactivate: { id: string; sort_order: number }[] = [];
  const toInsert: {
    restaurant_id: string;
    label: string;
    sort_order: number;
    is_active: boolean;
  }[] = [];

  for (let num = 1; num <= targetCount; num++) {
    const label = `Table ${num}`;
    const match = byLowerLabel.get(label.toLowerCase());
    if (match) {
      if (!match.is_active) {
        toReactivate.push({ id: match.id, sort_order: num });
      }
    } else {
      toInsert.push({
        restaurant_id: restaurantId,
        label,
        sort_order: num,
        is_active: true,
      });
    }
  }

  for (const row of toReactivate) {
    const { error: updateErr } = await supabase
      .from("restaurant_tables")
      .update({ is_active: true, sort_order: row.sort_order })
      .eq("id", row.id)
      .eq("restaurant_id", restaurantId);

    if (updateErr) {
      console.error("Failed to reactivate table:", updateErr.message);
      return {
        ok: false,
        error: mapDbError(updateErr, "Could not reactivate existing tables. Please try again."),
      };
    }
  }

  if (toInsert.length > 0) {
    const { error: insertErr } = await supabase
      .from("restaurant_tables")
      .insert(toInsert);

    if (insertErr) {
      if (insertErr.code === "23505") {
        return {
          ok: false,
          error: "Some table labels already exist. Please refresh and try again.",
        };
      }
      console.error("Failed to create tables:", insertErr.message);
      return {
        ok: false,
        error: mapDbError(insertErr, "Could not generate tables. Please try again."),
      };
    }
  }

  const activeCount =
    existing.filter((t) => t.is_active).length +
    toReactivate.length +
    toInsert.length;

  const added = toInsert.length;
  const reactivated = toReactivate.length;
  const totalChanged = added + reactivated;

  let message: string;
  if (totalChanged === 0) {
    if (activeCount > targetCount) {
      message = `You already have ${activeCount} tables. Use Remove on a table card to delete extra tables.`;
    } else {
      message = `All ${targetCount} tables are already ready.`;
    }
  } else {
    const parts: string[] = [];
    if (added > 0) parts.push(`${added} new ${added === 1 ? "table" : "tables"} added`);
    if (reactivated > 0) {
      parts.push(`${reactivated} ${reactivated === 1 ? "table" : "tables"} restored`);
    }
    message = `${parts.join(", ")}.`;
  }

  revalidatePath("/admin/qr");
  return { ok: true, added, reactivated, activeCount, message };
}

/**
 * Adds a single new table labelled "Table {max number + 1}".
 */
export async function addTableAction(): Promise<AddTableResult> {
  const auth = await getAuthedRestaurant();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;

  const { data: existingData, error: loadError } = await supabase
    .from("restaurant_tables")
    .select("label, sort_order")
    .eq("restaurant_id", restaurantId);

  if (loadError) {
    console.error("Failed to load tables:", loadError.message);
    return {
      ok: false,
      error: mapDbError(loadError, "Could not add table. Please try again."),
    };
  }

  const existing = existingData ?? [];
  const existingLabelsLower = new Set(
    existing.map((row) => row.label.trim().toLowerCase())
  );

  let maxNum = 0;
  for (const row of existing) {
    const parsedNum = extractTableNumber(row.label);
    if (parsedNum !== null && parsedNum > maxNum) {
      maxNum = parsedNum;
    }
  }

  let nextNum = maxNum + 1;
  while (existingLabelsLower.has(`table ${nextNum}`)) {
    nextNum += 1;
  }

  const label = `Table ${nextNum}`;

  const { data: created, error: insertErr } = await supabase
    .from("restaurant_tables")
    .insert({
      restaurant_id: restaurantId,
      label,
      sort_order: nextNum,
      is_active: true,
    })
    .select("id, restaurant_id, label, qr_token, sort_order, is_active, created_at")
    .single();

  if (insertErr || !created) {
    console.error("Failed to insert table:", insertErr?.message);
    return {
      ok: false,
      error: insertErr
        ? mapDbError(insertErr, "Could not add table. Please try again.")
        : "Could not add table. Please try again.",
    };
  }

  revalidatePath("/admin/qr");
  return {
    ok: true,
    table: {
      ...(created as RestaurantTableRow),
      hasOpenSession: false,
      hasSessionHistory: false,
    },
    message: `Added ${label}.`,
  };
}

/**
 * Renames a table. Does not change qr_token or printed QR code.
 */
export async function renameTableAction(input: {
  id: string;
  label: string;
}): Promise<RenameTableResult> {
  const parsed = renameTableSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Enter a valid table name.",
    };
  }

  const auth = await getAuthedRestaurant();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;
  const { id, label } = parsed.data;

  // Guard against case-insensitive duplicate labels across all tables (active or inactive).
  const { data: allTables } = await supabase
    .from("restaurant_tables")
    .select("id, label")
    .eq("restaurant_id", restaurantId);

  const conflict = (allTables ?? []).find(
    (row) =>
      row.id !== id && row.label.trim().toLowerCase() === label.toLowerCase()
  );
  if (conflict) {
    return {
      ok: false,
      error: `A table named "${label}" already exists.`,
    };
  }

  const { data: updated, error: updateErr } = await supabase
    .from("restaurant_tables")
    .update({ label })
    .eq("id", id)
    .eq("restaurant_id", restaurantId)
    .select("id, label")
    .maybeSingle();

  if (updateErr || !updated) {
    if (updateErr?.code === "23505") {
      return {
        ok: false,
        error: `A table named "${label}" already exists.`,
      };
    }
    console.error("Failed to rename table:", updateErr?.message);
    return {
      ok: false,
      error: updateErr
        ? mapDbError(updateErr, "Could not rename table. Please try again.")
        : "Table not found. Please refresh the page.",
    };
  }

  revalidatePath("/admin/qr");
  return { ok: true, id: updated.id as string, label: updated.label as string };
}

/**
 * Generates a brand-new secret qr_token (32 hex chars) on the server.
 * Never logs the token value.
 */
export async function regenerateTableQrAction(input: {
  id: string;
}): Promise<RegenerateQrResult> {
  const parsed = tableIdSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid table selected." };
  }

  const auth = await getAuthedRestaurant();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;
  const newToken = randomBytes(16).toString("hex");

  const { data: updated, error: updateErr } = await supabase
    .from("restaurant_tables")
    .update({ qr_token: newToken })
    .eq("id", parsed.data.id)
    .eq("restaurant_id", restaurantId)
    .select("id, qr_token")
    .maybeSingle();

  if (updateErr || !updated) {
    console.error("Failed to regenerate QR:", updateErr?.message);
    return {
      ok: false,
      error: updateErr
        ? mapDbError(updateErr, "Could not regenerate QR code. Please try again.")
        : "Table not found. Please refresh the page.",
    };
  }

  revalidatePath("/admin/qr");
  return {
    ok: true,
    id: updated.id as string,
    qr_token: updated.qr_token as string,
  };
}

/**
 * Removes a table following safety rules:
 * - Open session -> blocked with plain message.
 * - Past session history -> soft deactivate (is_active = false).
 * - Never used -> permanent delete (falls back to deactivate on FK 23503).
 */
export async function removeTableAction(input: {
  id: string;
}): Promise<RemoveTableResult> {
  const parsed = tableIdSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid table selected." };
  }

  const auth = await getAuthedRestaurant();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;
  const tableId = parsed.data.id;

  const { data: table, error: tableErr } = await supabase
    .from("restaurant_tables")
    .select("id, label")
    .eq("id", tableId)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();

  if (tableErr || !table) {
    return { ok: false, error: "Table not found. Please refresh the page." };
  }

  const { data: sessions, error: sessionsErr } = await supabase
    .from("table_sessions")
    .select("status")
    .eq("restaurant_id", restaurantId)
    .eq("table_id", tableId);

  if (sessionsErr) {
    console.error("Failed to check table sessions:", sessionsErr.message);
    return {
      ok: false,
      error: "Could not check active orders for this table. Please try again.",
    };
  }

  const sessionRows = sessions ?? [];
  const hasOpen = sessionRows.some((s) => s.status === "open");
  if (hasOpen) {
    return {
      ok: false,
      error:
        "This table has an active order. Close the table from the Orders page first.",
    };
  }

  const deactivate = async (): Promise<RemoveTableResult> => {
    const { error: deactErr } = await supabase
      .from("restaurant_tables")
      .update({ is_active: false })
      .eq("id", tableId)
      .eq("restaurant_id", restaurantId);

    if (deactErr) {
      console.error("Failed to deactivate table:", deactErr.message);
      return {
        ok: false,
        error: mapDbError(deactErr, "Could not remove table. Please try again."),
      };
    }

    revalidatePath("/admin/qr");
    return {
      ok: true,
      id: tableId,
      deactivated: true,
      message: `${table.label} has past orders, so it was hidden instead of deleted. Your old bills stay safe.`,
    };
  };

  if (sessionRows.length > 0) {
    return deactivate();
  }

  const { error: deleteErr } = await supabase
    .from("restaurant_tables")
    .delete()
    .eq("id", tableId)
    .eq("restaurant_id", restaurantId);

  if (deleteErr) {
    if (deleteErr.code === "23503") {
      return deactivate();
    }
    console.error("Failed to delete table:", deleteErr.message);
    return {
      ok: false,
      error: mapDbError(deleteErr, "Could not delete table. Please try again."),
    };
  }

  revalidatePath("/admin/qr");
  return {
    ok: true,
    id: tableId,
    deactivated: false,
    message: `${table.label} deleted.`,
  };
}

/**
 * Helper to fetch sorted active tables with session flags (used by server page).
 * Always verifies the logged-in admin and derives restaurant_id from membership.
 */
export async function fetchActiveTablesWithStatus(): Promise<
  TableWithStatus[] | null
> {
  const context = await getAdminContext();
  if (!context.restaurant) {
    return null;
  }
  const restaurantId = context.restaurant.id;
  const supabase = await createSupabaseServerClient();

  const [tablesResult, sessionsResult] = await Promise.all([
    supabase
      .from("restaurant_tables")
      .select("id, restaurant_id, label, qr_token, sort_order, is_active, created_at")
      .eq("restaurant_id", restaurantId)
      .eq("is_active", true),
    supabase
      .from("table_sessions")
      .select("table_id, status")
      .eq("restaurant_id", restaurantId),
  ]);

  if (tablesResult.error || sessionsResult.error) {
    console.error(
      "Failed to fetch QR tables:",
      tablesResult.error?.message ?? sessionsResult.error?.message
    );
    return null;
  }

  const openSet = new Set<string>();
  const historySet = new Set<string>();
  for (const session of sessionsResult.data ?? []) {
    historySet.add(session.table_id as string);
    if (session.status === "open") {
      openSet.add(session.table_id as string);
    }
  }

  const enriched: TableWithStatus[] = (
    (tablesResult.data ?? []) as RestaurantTableRow[]
  ).map((table) => ({
    ...table,
    hasOpenSession: openSet.has(table.id),
    hasSessionHistory: historySet.has(table.id),
  }));

  return sortTablesNaturally(enriched);
}
