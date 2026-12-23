"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { clearStoredToken } from "@/lib/customer/token";
import type { PublicMenuResponse } from "@/types/public";

export type MenuLoadState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; data: PublicMenuResponse }
  | { status: "invalid_table" }
  | { status: "error"; message: string };

const VISIBILITY_REFRESH_MS = 60 * 1000;

export type FreshMenuResult =
  | { ok: true; data: PublicMenuResponse }
  | { ok: false; kind: "invalid_table" }
  | { ok: false; kind: "error"; message: string };

interface MenuContextValue {
  slug: string;
  token: string | null;
  setToken: (token: string | null) => void;
  state: MenuLoadState;
  retry: () => void;
  refetchMenu: (options?: { silent?: boolean }) => Promise<FreshMenuResult>;
}

const MenuContext = createContext<MenuContextValue | null>(null);

export function MenuProvider({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [state, setState] = useState<MenuLoadState>({ status: "idle" });
  const hiddenAtRef = useRef<number | null>(null);
  const loadedTokenRef = useRef<string | null>(null);

  const refetchMenu = useCallback(
    async (options?: { silent?: boolean }): Promise<FreshMenuResult> => {
      const activeToken = token;
      if (!activeToken) {
        setState({ status: "idle" });
        return {
          ok: false,
          kind: "error",
          message: "Please scan the QR code on your table.",
        };
      }

      if (!options?.silent) {
        setState({ status: "loading" });
      }

      try {
        const url = `/api/public/menu?slug=${encodeURIComponent(slug)}&t=${encodeURIComponent(activeToken)}`;
        const response = await fetch(url, {
          method: "GET",
          cache: "no-store",
        });

        if (response.status === 404) {
          clearStoredToken(slug);
          setState({ status: "invalid_table" });
          return { ok: false, kind: "invalid_table" };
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
            // Ignore malformed body; keep minimum 15s hint.
          }
          const message = `Please wait ${retrySeconds} seconds and try again.`;
          // Keep showing last loaded menu data if available.
          if (!options?.silent && loadedTokenRef.current !== activeToken) {
            setState({ status: "error", message });
          }
          return { ok: false, kind: "error", message };
        }

        if (!response.ok) {
          const message =
            "Could not load the menu right now. Please try again.";
          if (!options?.silent) {
            setState({ status: "error", message });
          }
          return { ok: false, kind: "error", message };
        }

        const data = (await response.json()) as PublicMenuResponse;
        loadedTokenRef.current = activeToken;
        setState({ status: "ready", data });
        return { ok: true, data };
      } catch {
        const message =
          "Cannot connect right now. Please check your internet and try again.";
        if (!options?.silent) {
          setState({ status: "error", message });
        }
        return { ok: false, kind: "error", message };
      }
    },
    [slug, token]
  );

  // Fetch automatically when a new token is set (or not yet loaded).
  useEffect(() => {
    if (!token) {
      loadedTokenRef.current = null;
      return;
    }
    if (loadedTokenRef.current === token && state.status === "ready") {
      return;
    }
    const timer = window.setTimeout(() => {
      void refetchMenu({ silent: false });
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, refetchMenu]);

  // Refresh silently when returning to tab after >60s hidden.
  useEffect(() => {
    if (!token) return;

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === "visible") {
        const hiddenAt = hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (hiddenAt && Date.now() - hiddenAt > VISIBILITY_REFRESH_MS) {
          void refetchMenu({ silent: true });
        }
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [token, refetchMenu]);

  const retry = useCallback(() => {
    void refetchMenu({ silent: false });
  }, [refetchMenu]);

  const value = useMemo<MenuContextValue>(
    () => ({
      slug,
      token,
      setToken,
      state,
      retry,
      refetchMenu,
    }),
    [slug, token, state, retry, refetchMenu]
  );

  return <MenuContext value={value}>{children}</MenuContext>;
}

/**
 * Shared menu hook for /r/[slug] (Screen 1) and /r/[slug]/review (Screen 2).
 */
export function useMenu() {
  const ctx = useContext(MenuContext);
  if (!ctx) {
    throw new Error("useMenu must be used within a MenuProvider");
  }
  return ctx;
}
