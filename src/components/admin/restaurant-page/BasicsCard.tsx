"use client";

import { Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { FeatureTags } from "@/components/admin/restaurant-page/FeatureTags";

interface BasicsCardProps {
  slug: string;
  tagline: string;
  about: string;
  features: string[];
  disabled?: boolean;
  errors: Record<string, string>;
  onTaglineChange: (value: string) => void;
  onAboutChange: (value: string) => void;
  onFeaturesChange: (value: string[]) => void;
}

export function BasicsCard({
  slug,
  tagline,
  about,
  features,
  disabled = false,
  errors,
  onTaglineChange,
  onAboutChange,
  onFeaturesChange,
}: BasicsCardProps) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-headline-md font-bold text-on-surface">Basics</h2>
        <span className="inline-flex items-center gap-1 rounded-full bg-surface-container px-2.5 py-1 text-label-sm font-medium text-on-surface-variant">
          <Lock className="h-3 w-3" aria-hidden="true" />
          <span className="font-mono">{slug}</span>
        </span>
      </div>

      <label className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="text-label-md font-semibold text-on-surface">
            Tagline{" "}
            <span className="font-normal text-on-surface-variant">
              (optional)
            </span>
          </span>
          <span className="text-label-sm tabular-nums text-on-surface-variant">
            {tagline.length}/120
          </span>
        </div>
        <Input
          type="text"
          maxLength={120}
          value={tagline}
          onChange={(e) => onTaglineChange(e.target.value)}
          disabled={disabled}
          placeholder="e.g. Authentic North Indian flavours since 1998"
          aria-invalid={Boolean(errors.tagline)}
        />
        {errors.tagline ? (
          <span className="text-body-sm font-medium text-error">
            {errors.tagline}
          </span>
        ) : null}
      </label>

      <label className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="text-label-md font-semibold text-on-surface">
            About{" "}
            <span className="font-normal text-on-surface-variant">
              (optional)
            </span>
          </span>
          <span className="text-label-sm tabular-nums text-on-surface-variant">
            {about.length}/1500
          </span>
        </div>
        <textarea
          rows={4}
          maxLength={1500}
          value={about}
          onChange={(e) => onAboutChange(e.target.value)}
          disabled={disabled}
          placeholder="Tell guests about your kitchen, specialties, and family story."
          aria-invalid={Boolean(errors.about)}
          className="w-full rounded-md border border-outline-admin bg-surface-card px-4 py-3 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
        />
        {errors.about ? (
          <span className="text-body-sm font-medium text-error">
            {errors.about}
          </span>
        ) : (
          <span className="text-body-sm text-on-surface-variant">
            Plain text only; line breaks are preserved.
          </span>
        )}
      </label>

      <FeatureTags
        features={features}
        onChange={onFeaturesChange}
        disabled={disabled}
        error={errors.features}
      />
    </section>
  );
}
