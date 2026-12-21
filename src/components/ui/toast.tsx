"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastTone = "success" | "error";

interface ToastMessage {
  id: number;
  text: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (text: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idRef = useRef(0);

  const dismiss = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (text: string, tone: ToastTone = "success") => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      idRef.current += 1;
      setToast({ id: idRef.current, text, tone });
      timerRef.current = setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, 3000);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  return (
    <ToastContext value={{ showToast }}>
      {children}
      {toast ? (
        <div
          key={toast.id}
          role="status"
          aria-live={toast.tone === "error" ? "assertive" : "polite"}
          className={cn(
            "fixed inset-x-4 bottom-[calc(88px+env(safe-area-inset-bottom))] z-50 flex items-center gap-2 rounded-md px-4 py-3 shadow-lg print:hidden lg:inset-x-auto lg:bottom-auto lg:right-8 lg:top-6 lg:min-w-[260px]",
            toast.tone === "error"
              ? "bg-error text-on-error"
              : "bg-charcoal text-on-charcoal"
          )}
        >
          {toast.tone === "error" ? (
            <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-success-container" aria-hidden="true" />
          )}
          <span className="flex-1 text-label-md font-semibold">{toast.text}</span>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss notification"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full opacity-80 hover:opacity-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </ToastContext>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
