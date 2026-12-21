"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicMenuResponse } from "@/types/public";

export type MenuLoadState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; data: PublicMenuResponse }
  | { status: "invalid_table" }
  | { status: "error"; message: string };

const VISIBILITY_REFRESH_MS = 60 * 1000;

export function useMenu(
  slug: string,
  token: string | null,
  options?: {
    onSuccess?: (data: PublicMenuResponse) => void;
    onInvalidTable?: () => void;
  }
) {
  const [state, setState] = useState<MenuLoadState>({ status: "idle" });
  const hiddenAtRef = useRef<number | null>(null);
  const onSuccessRef = useRef(options?.onSuccess);
  const onInvalidRef = useRef(options?.onInvalidTable);

  useEffect(() => {
    onSuccessRef.current = options?.onSuccess;
    onInvalidRef.current = options?.onInvalidTable;
  });

  const fetchMenu = useCallback(
    async (silent = false) => {
      if (!token) {
        setState({ status: "idle" });
        return;
      }

      if (!silent) {
        setState({ status: "loading" });
      }

      try {
        const url = `/api/public/menu?slug=${encodeURIComponent(slug)}&t=${encodeURIComponent(token)}`;
        const response = await fetch(url, {
          method: "GET",
          cache: "no-store",
        });

        if (response.status === 404) {
          setState({ status: "invalid_table" });
          onInvalidRef.current?.();
          return;
        }

        if (!response.ok) {
          if (!silent) {
            setState({
              status: "error",
              message: "Could not load the menu right now. Please try again.",
            });
          }
          return;
        }

        const data = (await response.json()) as PublicMenuResponse;
        setState({ status: "ready", data });
        onSuccessRef.current?.(data);
      } catch {
        if (!silent) {
          setState({
            status: "error",
            message:
              "Cannot connect right now. Please check your internet and try again.",
          });
        }
      }
    },
    [slug, token]
  );

  useEffect(() => {
    if (!token) return;
    const timer = window.setTimeout(() => {
      void fetchMenu(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [token, fetchMenu]);

  useEffect(() => {
    if (!token) return;

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === "visible") {
        const hiddenAt = hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (hiddenAt && Date.now() - hiddenAt > VISIBILITY_REFRESH_MS) {
          void fetchMenu(true);
        }
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [token, fetchMenu]);

  const retry = useCallback(() => {
    void fetchMenu(false);
  }, [fetchMenu]);

  return { state, retry };
}
