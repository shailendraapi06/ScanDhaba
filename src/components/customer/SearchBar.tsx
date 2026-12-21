"use client";

import { Search, X } from "lucide-react";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

export function SearchBar({ value, onChange }: SearchBarProps) {
  return (
    <div className="relative flex w-full items-center">
      <Search
        className="pointer-events-none absolute left-3.5 h-5 w-5 text-on-surface-variant"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search Paneer, Biryani, Chai..."
        aria-label="Search menu items"
        className="min-h-[48px] w-full rounded-md border border-outline bg-surface-card pl-11 pr-12 text-base text-on-surface placeholder:text-on-surface-variant shadow-[0_2px_10px_rgba(31,41,55,0.04)] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
      />
      {value.length > 0 ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-0 flex h-12 w-12 cursor-pointer items-center justify-center rounded-md text-on-surface-variant hover:text-on-surface"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
