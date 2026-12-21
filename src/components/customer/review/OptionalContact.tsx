"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  CUSTOMER_NAME_MAX_LENGTH,
  CUSTOMER_PHONE_MAX_LENGTH,
} from "@/lib/validation/public";

interface OptionalContactProps {
  name: string;
  phone: string;
  phoneError: string | null;
  disabled?: boolean;
  onNameChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
}

export function OptionalContact({
  name,
  phone,
  phoneError,
  disabled = false,
  onNameChange,
  onPhoneChange,
}: OptionalContactProps) {
  const [expanded, setExpanded] = useState(false);

  const summary =
    name.trim() || phone.trim()
      ? [name.trim(), phone.trim()].filter(Boolean).join(" • ")
      : null;

  return (
    <div className="rounded-lg border border-outline bg-surface-card shadow-[0_2px_10px_rgba(31,41,55,0.04)]">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-2 px-4 py-3 text-left"
      >
        <div className="min-w-0">
          <span className="text-label-md font-semibold text-on-surface">
            Your name or phone (optional)
          </span>
          {!expanded && summary ? (
            <p className="truncate text-xs text-on-surface-variant">{summary}</p>
          ) : null}
        </div>
        {expanded ? (
          <ChevronUp
            className="h-5 w-5 shrink-0 text-on-surface-variant"
            aria-hidden="true"
          />
        ) : (
          <ChevronDown
            className="h-5 w-5 shrink-0 text-on-surface-variant"
            aria-hidden="true"
          />
        )}
      </button>

      {expanded ? (
        <div className="flex flex-col gap-3 border-t border-outline-subtle px-4 pb-4 pt-3">
          <label className="flex flex-col gap-1">
            <span className="text-label-md font-semibold text-on-surface">
              Your name
            </span>
            <input
              type="text"
              maxLength={CUSTOMER_NAME_MAX_LENGTH}
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              disabled={disabled}
              placeholder="e.g. Aarav"
              autoComplete="name"
              className="min-h-[48px] w-full rounded-md border border-outline bg-surface px-3.5 text-base text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-label-md font-semibold text-on-surface">
              Phone number
            </span>
            <input
              type="tel"
              inputMode="tel"
              maxLength={CUSTOMER_PHONE_MAX_LENGTH}
              value={phone}
              onChange={(e) => onPhoneChange(e.target.value)}
              disabled={disabled}
              placeholder="e.g. 98765 43210"
              autoComplete="tel"
              aria-invalid={Boolean(phoneError)}
              className="min-h-[48px] w-full rounded-md border border-outline bg-surface px-3.5 text-base text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
            />
            {phoneError ? (
              <span className="text-xs font-medium text-error">
                {phoneError}
              </span>
            ) : null}
          </label>
        </div>
      ) : null}
    </div>
  );
}
