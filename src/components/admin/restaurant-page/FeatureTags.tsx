"use client";

import { useState, type KeyboardEvent } from "react";
import { Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  FEATURE_MAX_COUNT,
  FEATURE_MAX_LENGTH,
} from "@/lib/validation/restaurantPage";

const SUGGESTED_FEATURES = [
  "Pure Veg",
  "Family Seating",
  "Air Conditioned",
  "Parking",
  "Free Wi-Fi",
  "Hygienic Kitchen",
];

interface FeatureTagsProps {
  features: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  error?: string;
}

export function FeatureTags({
  features,
  onChange,
  disabled = false,
  error,
}: FeatureTagsProps) {
  const [draft, setDraft] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const atLimit = features.length >= FEATURE_MAX_COUNT;

  function addTag(raw: string) {
    setLocalError(null);
    const cleaned = raw.trim();
    if (!cleaned) return;

    if (cleaned.length > FEATURE_MAX_LENGTH) {
      setLocalError(`Each tag must be ${FEATURE_MAX_LENGTH} characters or fewer.`);
      return;
    }

    if (features.length >= FEATURE_MAX_COUNT) {
      setLocalError(`You can add up to ${FEATURE_MAX_COUNT} feature tags.`);
      return;
    }

    const exists = features.some(
      (tag) => tag.toLowerCase() === cleaned.toLowerCase()
    );
    if (exists) {
      setLocalError(`"${cleaned}" is already added.`);
      return;
    }

    onChange([...features, cleaned]);
    setDraft("");
  }

  function removeTag(index: number) {
    setLocalError(null);
    onChange(features.filter((_, i) => i !== index));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      addTag(draft);
    }
  }

  const displayError = localError ?? error;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <span className="text-label-md font-semibold text-on-surface">
          Features{" "}
          <span className="font-normal text-on-surface-variant">
            (optional)
          </span>
        </span>
        <span className="text-label-sm tabular-nums text-on-surface-variant">
          {features.length}/{FEATURE_MAX_COUNT}
        </span>
      </div>

      {features.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Added features">
          {features.map((tag, index) => (
            <li
              key={tag}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-primary-container pl-3 pr-1 text-label-md font-semibold text-on-primary-container"
            >
              <span>{tag}</span>
              <button
                type="button"
                onClick={() => removeTag(index)}
                disabled={disabled}
                aria-label={`Remove ${tag}`}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-on-primary-container transition-colors hover:bg-primary/20 disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="flex items-center gap-2">
        <Input
          type="text"
          maxLength={FEATURE_MAX_LENGTH}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (localError) setLocalError(null);
          }}
          onKeyDown={handleKeyDown}
          disabled={disabled || atLimit}
          placeholder={
            atLimit ? "Maximum 12 tags added" : "e.g. Pure Veg, Parking"
          }
          aria-label="New feature tag"
        />
        <button
          type="button"
          onClick={() => addTag(draft)}
          disabled={disabled || atLimit || draft.trim().length === 0}
          className="inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md border border-outline-admin bg-surface-card px-4 text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>

      {!atLimit ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-label-sm text-on-surface-variant">Quick add:</span>
          {SUGGESTED_FEATURES.filter(
            (s) => !features.some((f) => f.toLowerCase() === s.toLowerCase())
          ).map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={disabled}
              onClick={() => addTag(suggestion)}
              className="inline-flex min-h-[32px] cursor-pointer items-center rounded-full border border-outline-variant bg-surface-admin px-3 text-label-sm font-medium text-on-surface-variant transition-colors hover:border-primary hover:text-on-surface disabled:opacity-50"
            >
              + {suggestion}
            </button>
          ))}
        </div>
      ) : null}

      {displayError ? (
        <p role="alert" className="text-body-sm font-medium text-error">
          {displayError}
        </p>
      ) : null}
    </div>
  );
}
