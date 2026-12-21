"use client";

import { ORDER_NOTE_MAX_LENGTH } from "@/lib/validation/public";

interface NotesFieldProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function NotesField({
  value,
  onChange,
  disabled = false,
}: NotesFieldProps) {
  return (
    <label className="flex w-full flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-label-md font-semibold text-on-surface">
          Cooking instructions{" "}
          <span className="font-normal text-on-surface-variant">
            (optional)
          </span>
        </span>
        <span className="text-xs tabular-nums text-on-surface-variant">
          {value.length}/{ORDER_NOTE_MAX_LENGTH}
        </span>
      </div>
      <textarea
        rows={2}
        maxLength={ORDER_NOTE_MAX_LENGTH}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder="e.g. Make Paneer medium spicy, serve naan hot"
        className="w-full rounded-md border border-outline bg-surface-card p-3 text-base text-on-surface placeholder:text-on-surface-variant shadow-[0_2px_10px_rgba(31,41,55,0.04)] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
      />
    </label>
  );
}
