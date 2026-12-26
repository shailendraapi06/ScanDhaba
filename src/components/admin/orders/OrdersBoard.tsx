"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Receipt } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  cardMatchesFilter,
  fetchOrdersBoard,
} from "@/lib/admin/ordersBoard";
import {
  playNewOrderBeep,
  unlockOrderSound,
} from "@/lib/admin/orderSound";
import {
  closeSessionAction,
  getBillDetail,
  recordPaymentAction,
  resolvePaymentAction,
  setOrderStatusAction,
} from "@/app/admin/(panel)/actions";
import { useToast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { BillDialog } from "@/components/bill/BillDialog";
import { ConnectionDot } from "@/components/admin/orders/ConnectionDot";
import { SoundControl } from "@/components/admin/orders/SoundControl";
import { SummaryStrip } from "@/components/admin/orders/SummaryStrip";
import { FilterChips } from "@/components/admin/orders/FilterChips";
import { TableCard } from "@/components/admin/orders/TableCard";
import { MarkPaidSheet } from "@/components/admin/orders/MarkPaidSheet";
import { CloseTableDialog } from "@/components/admin/orders/CloseTableDialog";
import type { BillData } from "@/types/bill";
import type {
  AdminOrderWithItems,
  AdminTableCardData,
  OrdersBoardData,
  OrdersFilter,
} from "@/types/adminOrders";

const SOUND_MUTE_STORAGE_KEY = "scandhaba_admin_sound_muted";

interface OrdersBoardProps {
  restaurantId: string;
  soundAlertsEnabled: boolean;
  initialData: OrdersBoardData;
}

function collectUnhandledOrderIds(data: OrdersBoardData): Set<string> {
  const ids = new Set<string>();
  for (const card of data.cards) {
    for (const order of card.orders) {
      if (order.status === "new" || order.status === "pending_approval") {
        ids.add(order.id);
      }
    }
  }
  return ids;
}

export function OrdersBoard({
  restaurantId,
  soundAlertsEnabled,
  initialData,
}: OrdersBoardProps) {
  const { showToast } = useToast();

  const [board, setBoard] = useState<OrdersBoardData>(initialData);
  const [activeFilter, setActiveFilter] = useState<OrdersFilter>("all");
  const [isLive, setIsLive] = useState(false);
  const [nowMs, setNowMs] = useState(() => new Date(initialData.fetchedAt).getTime());

  const [soundUnlocked, setSoundUnlocked] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [markPaidCard, setMarkPaidCard] = useState<AdminTableCardData | null>(null);
  const [closeTableCard, setCloseTableCard] = useState<AdminTableCardData | null>(null);
  const [cancelOrderTarget, setCancelOrderTarget] =
    useState<AdminOrderWithItems | null>(null);

  const [billOpen, setBillOpen] = useState(false);
  const [billSessionId, setBillSessionId] = useState<string | null>(null);
  const [billLoading, setBillLoading] = useState(false);
  const [billError, setBillError] = useState<string | null>(null);
  const [billData, setBillData] = useState<BillData | null>(null);
  const billRequestIdRef = useRef(0);

  // Refs for realtime callbacks & new-order diffing (never fire on first load).
  const seenUnhandledIdsRef = useRef<Set<string>>(
    collectUnhandledOrderIds(initialData)
  );
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refetchingRef = useRef(false);
  const soundEnabledRef = useRef(soundAlertsEnabled);
  const soundUnlockedRef = useRef(soundUnlocked);
  const soundMutedRef = useRef(soundMuted);
  const baseTitleRef = useRef<string>("ScanDhaba");

  useEffect(() => {
    soundEnabledRef.current = soundAlertsEnabled;
    soundUnlockedRef.current = soundUnlocked;
    soundMutedRef.current = soundMuted;
  });

  // Restore mute preference from localStorage safely.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SOUND_MUTE_STORAGE_KEY);
      if (saved === "true") {
        const timer = window.setTimeout(() => setSoundMuted(true), 0);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // Ignore storage errors.
    }
  }, []);

  // Capture base document.title and keep it prefixed with unhandled new order count.
  useEffect(() => {
    const clean = document.title.replace(/^\(\d+\)\s+New orders\s+\|\s+/i, "");
    baseTitleRef.current = clean || "ScanDhaba";
    return () => {
      document.title = baseTitleRef.current;
    };
  }, []);

  useEffect(() => {
    const unhandledCount = collectUnhandledOrderIds(board).size;
    if (unhandledCount > 0) {
      document.title = `(${unhandledCount}) New orders | ${baseTitleRef.current}`;
    } else {
      document.title = baseTitleRef.current;
    }
  }, [board]);

  // Relative time ticker every minute.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  const refetchBoard = useCallback(async () => {
    if (refetchingRef.current) return;
    refetchingRef.current = true;
    try {
      const supabase = createSupabaseBrowserClient();
      const nextData = await fetchOrdersBoard(supabase, restaurantId);

      // Compare unhandled order IDs to detect truly new arrivals.
      const prevIds = seenUnhandledIdsRef.current;
      const nextIds = collectUnhandledOrderIds(nextData);
      const newlyArrivedTables: string[] = [];

      for (const card of nextData.cards) {
        const hasFreshOrder = card.orders.some(
          (order) =>
            (order.status === "new" || order.status === "pending_approval") &&
            !prevIds.has(order.id)
        );
        if (hasFreshOrder) {
          newlyArrivedTables.push(card.tableLabel);
        }
      }

      seenUnhandledIdsRef.current = nextIds;
      setBoard(nextData);
      setNowMs(Date.now());

      if (newlyArrivedTables.length > 0) {
        if (
          soundEnabledRef.current &&
          soundUnlockedRef.current &&
          !soundMutedRef.current
        ) {
          playNewOrderBeep();
        }
        const message =
          newlyArrivedTables.length === 1
            ? `New order from ${newlyArrivedTables[0]}`
            : `New orders from ${newlyArrivedTables.join(", ")}`;
        showToast(message, "success");
      }
    } catch {
      // Keep last known board; next poll/reconnect will retry.
    } finally {
      refetchingRef.current = false;
    }
  }, [restaurantId, showToast]);

  const scheduleRefetch = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      void refetchBoard();
    }, 300);
  }, [refetchBoard]);

  // Supabase Realtime subscription on orders, payments, table_sessions.
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`admin-orders-${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => scheduleRefetch()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "payments",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => scheduleRefetch()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "table_sessions",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => scheduleRefetch()
      )
      .subscribe((status) => {
        const subscribed = status === "SUBSCRIBED";
        setIsLive(subscribed);
        if (subscribed) {
          // Catch any events missed during reconnect.
          scheduleRefetch();
        }
      });

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      void supabase.removeChannel(channel);
    };
  }, [restaurantId, scheduleRefetch]);

  // Polling: 10s fallback when not live, 60s safety net when live.
  useEffect(() => {
    const intervalMs = isLive ? 60 * 1000 : 10 * 1000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refetchBoard();
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isLive, refetchBoard]);

  // Refetch on tab visible & network online.
  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === "visible") {
        void refetchBoard();
      }
    }
    function handleOnline() {
      void refetchBoard();
    }
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("online", handleOnline);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("online", handleOnline);
    };
  }, [refetchBoard]);

  const filterCounts = useMemo<Record<OrdersFilter, number>>(
    () => ({
      all: board.cards.length,
      unpaid: board.cards.filter((c) => cardMatchesFilter(c, "unpaid")).length,
      preparing: board.cards.filter((c) => cardMatchesFilter(c, "preparing"))
        .length,
      served: board.cards.filter((c) => cardMatchesFilter(c, "served")).length,
    }),
    [board.cards]
  );

  const visibleCards = useMemo(
    () => board.cards.filter((card) => cardMatchesFilter(card, activeFilter)),
    [board.cards, activeFilter]
  );

  async function handleEnableSound() {
    const ok = await unlockOrderSound();
    if (ok) {
      setSoundUnlocked(true);
      setSoundMuted(false);
      try {
        window.localStorage.setItem(SOUND_MUTE_STORAGE_KEY, "false");
      } catch {
        // Ignore.
      }
      playNewOrderBeep();
      showToast("Sound alerts enabled", "success");
    } else {
      showToast("Could not enable sound in this browser.", "error");
    }
  }

  function handleToggleMute() {
    setSoundMuted((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SOUND_MUTE_STORAGE_KEY, String(next));
      } catch {
        // Ignore.
      }
      return next;
    });
  }

  async function handleOrderStatusChange(
    order: AdminOrderWithItems,
    newStatus: "new" | "preparing" | "served"
  ) {
    if (busyAction !== null) return;
    setBusyAction(`order:${order.id}:${newStatus}`);
    try {
      const result = await setOrderStatusAction({
        orderId: order.id,
        newStatus,
        expectedUpdatedAt: order.updated_at,
      });

      if (!result.ok) {
        showToast(result.message, "error");
        await refetchBoard();
        return;
      }

      const label =
        newStatus === "new"
          ? `Order #${order.order_no} approved`
          : newStatus === "preparing"
            ? `Order #${order.order_no} started preparing`
            : `Order #${order.order_no} marked served`;
      showToast(label, "success");
      await refetchBoard();
    } catch {
      showToast("Cannot connect right now. Please try again.", "error");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConfirmCancelOrder() {
    if (!cancelOrderTarget || busyAction !== null) return;
    const order = cancelOrderTarget;
    setBusyAction(`order:${order.id}:cancelled`);
    try {
      const result = await setOrderStatusAction({
        orderId: order.id,
        newStatus: "cancelled",
        expectedUpdatedAt: order.updated_at,
      });

      setCancelOrderTarget(null);
      if (!result.ok) {
        showToast(result.message, "error");
        await refetchBoard();
        return;
      }

      showToast(`Order #${order.order_no} cancelled`, "success");
      await refetchBoard();
    } catch {
      setCancelOrderTarget(null);
      showToast("Cannot connect right now. Please try again.", "error");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleResolvePayment(
    paymentId: string,
    action: "confirm" | "reject"
  ) {
    if (busyAction !== null) return;
    setBusyAction(`pay:${paymentId}:${action}`);
    try {
      const result = await resolvePaymentAction({ paymentId, action });
      if (!result.ok) {
        showToast(result.message, "error");
        await refetchBoard();
        return;
      }

      showToast(
        action === "confirm" ? "Payment confirmed" : "Payment claim rejected",
        "success"
      );
      await refetchBoard();
    } catch {
      showToast("Cannot connect right now. Please try again.", "error");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRecordPayment(
    sessionId: string,
    amountPaise: number,
    method: "cash" | "upi_counter"
  ) {
    if (busyAction !== null) return;
    setBusyAction(`record:${sessionId}`);
    try {
      const result = await recordPaymentAction({
        sessionId,
        amountPaise,
        method,
      });
      if (!result.ok) {
        setMarkPaidCard(null);
        showToast(result.message, "error");
        await refetchBoard();
        return;
      }

      setMarkPaidCard(null);
      showToast(
        result.data.payment_status === "paid"
          ? "Table marked paid"
          : "Partial payment recorded",
        "success"
      );
      await refetchBoard();
    } catch {
      setMarkPaidCard(null);
      showToast("Cannot connect right now. Please try again.", "error");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCloseSession(
    sessionId: string,
    force: boolean,
    reason: string | null
  ) {
    if (busyAction !== null) return;
    setBusyAction(`close:${sessionId}`);
    try {
      const result = await closeSessionAction({ sessionId, force, reason });
      setCloseTableCard(null);
      if (!result.ok) {
        showToast(result.message, "error");
        await refetchBoard();
        return;
      }

      showToast("Table closed", "success");
      await refetchBoard();
    } catch {
      setCloseTableCard(null);
      showToast("Cannot connect right now. Please try again.", "error");
    } finally {
      setBusyAction(null);
    }
  }

  async function loadBillForSession(sessionId: string) {
    const reqId = billRequestIdRef.current + 1;
    billRequestIdRef.current = reqId;
    setBillSessionId(sessionId);
    setBillOpen(true);
    setBillLoading(true);
    setBillError(null);
    setBillData(null);

    try {
      const result = await getBillDetail(sessionId);
      if (billRequestIdRef.current !== reqId) return;

      if (!result.ok) {
        setBillError(result.message);
        return;
      }
      setBillData(result.data);
    } catch {
      if (billRequestIdRef.current !== reqId) return;
      setBillError("Could not load the bill right now. Please try again.");
    } finally {
      if (billRequestIdRef.current === reqId) {
        setBillLoading(false);
      }
    }
  }

  function handleCloseBill() {
    billRequestIdRef.current += 1;
    setBillOpen(false);
    setBillLoading(false);
    setBillError(null);
    setBillData(null);
    setBillSessionId(null);
  }

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-headline-lg font-bold text-on-surface">
              Live Table Orders
            </h1>
            <ConnectionDot live={isLive} />
          </div>
          <p className="text-body-sm text-on-surface-variant lg:text-body-md">
            Everything you need for each table is right on its card.
          </p>
        </div>

        <SoundControl
          soundAlertsEnabled={soundAlertsEnabled}
          soundUnlocked={soundUnlocked}
          muted={soundMuted}
          onEnable={() => void handleEnableSound()}
          onToggleMute={handleToggleMute}
        />
      </header>

      {/* Summary strip */}
      <SummaryStrip summary={board.summary} />

      {/* Filters */}
      <FilterChips
        activeFilter={activeFilter}
        counts={filterCounts}
        onSelect={setActiveFilter}
      />

      {/* Cards grid / empty states */}
      {board.cards.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-3 rounded-lg border border-outline-variant bg-surface-card p-10 text-center lg:p-14">
          <Receipt
            className="h-12 w-12 text-on-surface-variant"
            aria-hidden="true"
          />
          <h2 className="text-headline-md font-bold text-on-surface">
            No active tables
          </h2>
          <p className="max-w-sm text-body-md text-on-surface-variant">
            No active tables. New orders will appear here.
          </p>
        </section>
      ) : visibleCards.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-3 rounded-lg border border-outline-variant bg-surface-card p-10 text-center">
          <h2 className="text-title-lg font-semibold text-on-surface">
            No tables match this filter
          </h2>
          <p className="text-body-sm text-on-surface-variant">
            Switch back to All to see every active table.
          </p>
          <button
            type="button"
            onClick={() => setActiveFilter("all")}
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card px-5 text-label-md font-semibold text-on-surface hover:bg-surface-container"
          >
            Show All
          </button>
        </section>
      ) : (
        <section
          aria-label="Active table order cards"
          className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 lg:gap-5"
        >
          {visibleCards.map((card) => (
            <TableCard
              key={card.session.id}
              card={card}
              nowMs={nowMs}
              busyAction={busyAction}
              onOrderStatusChange={(order, status) =>
                void handleOrderStatusChange(order, status)
              }
              onRequestCancelOrder={(order) => setCancelOrderTarget(order)}
              onResolvePayment={(paymentId, action) =>
                void handleResolvePayment(paymentId, action)
              }
              onOpenMarkPaid={(c) => setMarkPaidCard(c)}
              onOpenCloseTable={(c) => setCloseTableCard(c)}
              onOpenBill={(c) => void loadBillForSession(c.session.id)}
            />
          ))}
        </section>
      )}

      {/* Mark as Paid Sheet / Dialog */}
      <MarkPaidSheet
        card={markPaidCard}
        loading={
          markPaidCard !== null &&
          busyAction === `record:${markPaidCard.session.id}`
        }
        onCancel={() => setMarkPaidCard(null)}
        onConfirm={(sessionId, amountPaise, method) =>
          void handleRecordPayment(sessionId, amountPaise, method)
        }
      />

      {/* Close Table Confirmation Dialog */}
      <CloseTableDialog
        card={closeTableCard}
        loading={
          closeTableCard !== null &&
          busyAction === `close:${closeTableCard.session.id}`
        }
        onCancel={() => setCloseTableCard(null)}
        onConfirm={(sessionId, force, reason) =>
          void handleCloseSession(sessionId, force, reason)
        }
      />

      {/* Cancel / Reject Order Confirmation */}
      <ConfirmDialog
        open={cancelOrderTarget !== null}
        title={
          cancelOrderTarget
            ? cancelOrderTarget.status === "pending_approval"
              ? `Reject order #${cancelOrderTarget.order_no}?`
              : `Cancel order #${cancelOrderTarget.order_no}?`
            : "Cancel order?"
        }
        description="This order will be struck through and removed from the table's bill."
        confirmLabel={
          cancelOrderTarget?.status === "pending_approval"
            ? "Reject order"
            : "Cancel order"
        }
        cancelLabel="Keep order"
        destructive
        loading={
          cancelOrderTarget !== null &&
          busyAction === `order:${cancelOrderTarget.id}:cancelled`
        }
        onCancel={() => setCancelOrderTarget(null)}
        onConfirm={() => void handleConfirmCancelOrder()}
      />

      {/* Bill Preview / Print / PDF / JPG Dialog */}
      <BillDialog
        open={billOpen}
        bill={billData}
        loading={billLoading}
        error={billError}
        onRetry={
          billSessionId ? () => void loadBillForSession(billSessionId) : undefined
        }
        onClose={handleCloseBill}
      />
    </div>
  );
}
