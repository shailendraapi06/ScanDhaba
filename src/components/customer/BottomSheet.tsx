"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type TouchEvent,
} from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  hideHeaderTitle?: boolean;
  headerBadge?: ReactNode;
  children: ReactNode;
  className?: string;
}

const SWIPE_CLOSE_THRESHOLD_PX = 96;

/**
 * Mobile-first bottom sheet with:
 * - Slide-up animation (respects prefers-reduced-motion)
 * - Drag handle + swipe-down to close
 * - Tap-outside & Escape to close
 * - Body scroll lock + overscroll-behavior: contain
 * - Basic focus trap & aria attributes
 */
export function BottomSheet({
  open,
  onClose,
  title,
  hideHeaderTitle = false,
  headerBadge,
  children,
  className,
}: BottomSheetProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const startYRef = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    const prevFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";

    // Move focus into dialog on open
    const focusTimer = window.setTimeout(() => {
      const dialog = dialogRef.current;
      if (!dialog) return;
      const firstFocusable = dialog.querySelector<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      firstFocusable?.focus();
    }, 20);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      prevFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    startYRef.current = event.touches[0]?.clientY ?? null;
  }

  function handleTouchMove(event: TouchEvent<HTMLDivElement>) {
    if (startYRef.current === null) return;
    const currentY = event.touches[0]?.clientY ?? startYRef.current;
    const delta = currentY - startYRef.current;
    if (delta > 0) {
      setDragOffset(delta);
    }
  }

  function handleTouchEnd() {
    if (dragOffset > SWIPE_CLOSE_THRESHOLD_PX) {
      setDragOffset(0);
      startYRef.current = null;
      onClose();
      return;
    }
    setDragOffset(0);
    startYRef.current = null;
  }

  return (
    <div
      className="fixed inset-0 z-40 mx-auto flex max-w-[480px] flex-col justify-end bg-charcoal/45"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={
          dragOffset > 0
            ? { transform: `translateY(${dragOffset}px)`, transition: "none" }
            : undefined
        }
        className={cn(
          "sheet-slide-up flex max-h-[88dvh] flex-col overflow-hidden rounded-t-[24px] bg-surface-card shadow-[0_-4px_24px_rgba(31,41,55,0.16)]",
          className
        )}
      >
        {/* Drag handle & header (swipe-down zone) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="relative flex shrink-0 flex-col px-4 pb-2 pt-3"
        >
          <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-outline" aria-hidden="true" />

          <div className="flex items-center justify-between gap-2">
            {hideHeaderTitle ? (
              <span id={titleId} className="sr-only">
                {title}
              </span>
            ) : (
              <div className="flex min-w-0 items-center gap-2">
                <h2
                  id={titleId}
                  className="truncate font-headline text-headline-md text-on-surface"
                >
                  {title}
                </h2>
                {headerBadge}
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className={cn(
                "inline-flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border border-outline bg-surface-card text-on-surface transition-colors hover:bg-surface-container",
                hideHeaderTitle && "absolute right-4 top-2.5 z-10 shadow-sm"
              )}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>
  );
}
