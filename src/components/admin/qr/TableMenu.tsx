"use client";

import { useEffect, useRef, useState } from "react";
import { MoreVertical, Pencil, RefreshCw, Trash2 } from "lucide-react";

interface TableMenuProps {
  tableLabel: string;
  disabled?: boolean;
  onRename: () => void;
  onRegenerate: () => void;
  onRemove: () => void;
}

export function TableMenu({
  tableLabel,
  disabled = false,
  onRename,
  onRegenerate,
  onRemove,
}: TableMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More options for ${tableLabel}`}
        className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-md text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface disabled:cursor-not-allowed disabled:opacity-50"
      >
        <MoreVertical className="h-5 w-5" aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-12 z-20 min-w-[180px] rounded-md border border-outline-variant bg-surface-card p-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onRename();
            }}
            className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-sm px-3 text-left text-label-md font-semibold text-on-surface hover:bg-surface-container"
          >
            <Pencil className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
            <span>Rename</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onRegenerate();
            }}
            className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-sm px-3 text-left text-label-md font-semibold text-on-surface hover:bg-surface-container"
          >
            <RefreshCw
              className="h-4 w-4 text-on-surface-variant"
              aria-hidden="true"
            />
            <span>Regenerate QR</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onRemove();
            }}
            className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-sm px-3 text-left text-label-md font-semibold text-on-error-container hover:bg-error-container/70"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Remove</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
