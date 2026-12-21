"use client";

import { useEffect, useId, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ResponsiveSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * Responsive overlay matching the Stitch admin designs:
 * - Phone: bottom sheet (`rounded-t-xl-admin`, max 90dvh)
 * - Desktop (`lg+`): right-side drawer (`w-full max-w-md h-full`)
 */
export function ResponsiveSheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: ResponsiveSheetProps) {
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-charcoal/50 lg:items-stretch lg:justify-end"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={cn(
          "flex max-h-[90dvh] w-full flex-col rounded-t-[20px] bg-surface-card shadow-2xl lg:h-full lg:max-h-none lg:max-w-md lg:rounded-none",
          className
        )}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-outline-variant px-6 py-4">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-headline-md font-bold text-on-surface"
            >
              {title}
            </h2>
            {description ? (
              <p
                id={descriptionId}
                className="mt-0.5 text-body-sm text-on-surface-variant"
              >
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-md bg-surface-container text-on-surface transition-colors hover:bg-outline"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-4">{children}</div>

        {/* Optional footer */}
        {footer ? (
          <div className="shrink-0 border-t border-outline-variant bg-surface-card px-6 py-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
            {footer}
          </div>
        ) : (
          <div className="h-[env(safe-area-inset-bottom)] shrink-0 lg:hidden" />
        )}
      </div>
    </div>
  );
}
