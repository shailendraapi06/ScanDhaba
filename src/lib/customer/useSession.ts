"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clearStoredToken } from "@/lib/customer/token";
import type { PublicSessionResponse } from "@/types/public";

export type SessionLoadState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; data: PublicSessionResponse }
  | { status: "invalid_table" }
  | { status: "error"; message: string };

const POLL_NORMAL_MS = 5 * 1000;
const POLL_BACKOFF_MS = 15 * 1000;

/**
 * Polls GET /api/public/session every 5s while visible (backs off to 15s on error),
 * pauses while hidden, refetches immediately on visibility/online, skips overlapping
 * requests, and ignores out-of-order responses.
 */
export function useSession(slug: string, token: string | null) {
  const [state, setState] = useState<SessionLoadState>({ status: "idle" });
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [hadSessionOnce, setHadSessionOnce] = useState(false);

  const inFlightRef = useRef(false);
  const seqRef = useRef(0);
  const hasDataRef = useRef(false);
  const backoffRef = useRef(false);
  const backoffDelayMsRef = useRef(POLL_BACKOFF_MS);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unmountedRef = useRef(false);

  const clearScheduled = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const fetchOnce = useCallback(
    async (options?: { initial?: boolean }): Promise<void> => {
      if (!token || inFlightRef.current) return;

      inFlightRef.current = true;
      const mySeq = ++seqRef.current;

      if (options?.initial && !hasDataRef.current) {
        setState({ status: "loading" });
      }

      try {
        const url = `/api/public/session?slug=${encodeURIComponent(slug)}&t=${encodeURIComponent(token)}`;
        const response = await fetch(url, {
          method: "GET",
          cache: "no-store",
        });

        if (unmountedRef.current || mySeq !== seqRef.current) return;

        if (response.status === 404) {
          clearStoredToken(slug);
          setIsReconnecting(false);
          backoffRef.current = false;
          setState({ status: "invalid_table" });
          return;
        }

        if (response.status === 429) {
          let retrySeconds = 15;
          try {
            const errBody = (await response.json()) as {
              retry_after_seconds?: unknown;
            };
            if (
              typeof errBody.retry_after_seconds === "number" &&
              Number.isFinite(errBody.retry_after_seconds)
            ) {
              retrySeconds = Math.max(15, Math.ceil(errBody.retry_after_seconds));
            }
          } catch {
            // Keep default 15s backoff.
          }
          backoffRef.current = true;
          backoffDelayMsRef.current = retrySeconds * 1000;
          if (!hasDataRef.current) {
            setState({
              status: "error",
              message: "Please wait a moment and try again.",
            });
          }
          return;
        }

        if (!response.ok) {
          backoffRef.current = true;
          backoffDelayMsRef.current = POLL_BACKOFF_MS;
          if (hasDataRef.current) {
            setIsReconnecting(true);
          } else {
            setState({
              status: "error",
              message: "Could not load your order right now. Please try again.",
            });
          }
          return;
        }

        const data = (await response.json()) as PublicSessionResponse;
        if (unmountedRef.current || mySeq !== seqRef.current) return;

        hasDataRef.current = true;
        backoffRef.current = false;
        backoffDelayMsRef.current = POLL_BACKOFF_MS;
        setIsReconnecting(false);
        if (data.session) {
          setHadSessionOnce(true);
        }
        setState({ status: "ready", data });
      } catch {
        if (unmountedRef.current || mySeq !== seqRef.current) return;
        backoffRef.current = true;
        if (hasDataRef.current) {
          setIsReconnecting(true);
        } else {
          setState({
            status: "error",
            message:
              "Cannot connect right now. Please check your internet and try again.",
          });
        }
      } finally {
        inFlightRef.current = false;
      }
    },
    [slug, token]
  );

  const scheduleNextRef = useRef<() => void>(() => {});

  const scheduleNext = useCallback(() => {
    clearScheduled();
    if (!token || unmountedRef.current) return;
    if (document.visibilityState !== "visible") return;

    const delay = backoffRef.current
      ? Math.max(backoffDelayMsRef.current, POLL_BACKOFF_MS)
      : POLL_NORMAL_MS;
    timerRef.current = setTimeout(() => {
      if (document.visibilityState === "visible") {
        void fetchOnce().finally(() => {
          scheduleNextRef.current();
        });
      }
    }, delay);
  }, [token, clearScheduled, fetchOnce]);

  useEffect(() => {
    scheduleNextRef.current = scheduleNext;
  }, [scheduleNext]);

  const refetchNow = useCallback(async () => {
    clearScheduled();
    await fetchOnce();
    scheduleNext();
  }, [clearScheduled, fetchOnce, scheduleNext]);

  const retry = useCallback(() => {
    clearScheduled();
    void fetchOnce({ initial: true }).finally(() => {
      scheduleNext();
    });
  }, [clearScheduled, fetchOnce, scheduleNext]);

  useEffect(() => {
    unmountedRef.current = false;
    hasDataRef.current = false;
    backoffRef.current = false;

    if (!token) {
      return;
    }

    const startTimer = window.setTimeout(() => {
      void fetchOnce({ initial: true }).finally(() => {
        scheduleNext();
      });
    }, 0);

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        void fetchOnce().finally(() => {
          scheduleNext();
        });
      } else {
        clearScheduled();
      }
    }

    function handleOnline() {
      if (document.visibilityState === "visible") {
        void fetchOnce().finally(() => {
          scheduleNext();
        });
      }
    }

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("online", handleOnline);

    return () => {
      unmountedRef.current = true;
      window.clearTimeout(startTimer);
      clearScheduled();
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("online", handleOnline);
    };
  }, [token, fetchOnce, scheduleNext, clearScheduled]);

  return { state, isReconnecting, hadSessionOnce, refetchNow, retry };
}
