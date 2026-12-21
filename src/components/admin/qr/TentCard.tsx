"use client";

import { useState } from "react";
import { UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";

interface TentCardProps {
  restaurantName: string;
  logoUrl: string | null;
  tableLabel: string;
  qrDataUrl: string | null;
  compact?: boolean;
  className?: string;
}

/**
 * Printable tent-card visual matching the Stitch QR preview.
 * Plain white background with brand orange accents, crisp in both color and B&W print.
 * Uses crossOrigin="anonymous" on the logo and silently falls back if it fails to load.
 */
export function TentCard({
  restaurantName,
  logoUrl,
  tableLabel,
  qrDataUrl,
  compact = false,
  className,
}: TentCardProps) {
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  const showLogo = Boolean(logoUrl && logoUrl !== failedLogoUrl);

  return (
    <div
      className={cn(
        "relative flex flex-col items-center overflow-hidden rounded-lg border border-outline-variant bg-white text-center shadow-sm",
        compact ? "w-full max-w-[220px] p-4 pb-5" : "w-full p-5 pb-6",
        className
      )}
    >
      {/* Top orange accent bar */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-2 bg-primary print:bg-[#F97316]"
      />

      {/* Logo or fallback brand square */}
      <div className={cn("mt-1", compact ? "mb-1.5" : "mb-2")}>
        {showLogo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl!}
            alt={`${restaurantName} logo`}
            crossOrigin="anonymous"
            onError={() => setFailedLogoUrl(logoUrl)}
            className={cn(
              "rounded-md border border-outline-variant bg-white object-cover",
              compact ? "h-9 w-9" : "h-12 w-12"
            )}
          />
        ) : (
          <div
            className={cn(
              "flex items-center justify-center rounded-md bg-primary text-on-primary",
              compact ? "h-9 w-9" : "h-11 w-11"
            )}
          >
            <UtensilsCrossed
              className={compact ? "h-5 w-5" : "h-6 w-6"}
              aria-hidden="true"
            />
          </div>
        )}
      </div>

      {/* Restaurant name */}
      <p
        className={cn(
          "line-clamp-2 font-bold leading-tight text-on-surface",
          compact ? "text-title-md" : "text-title-lg"
        )}
      >
        {restaurantName}
      </p>

      <div
        aria-hidden="true"
        className={cn(
          "h-1 w-12 rounded-full bg-primary",
          compact ? "my-2" : "my-2.5"
        )}
      />

      {/* QR code */}
      <div
        className={cn(
          "flex items-center justify-center rounded-md border border-outline-variant bg-white p-1.5",
          compact ? "h-28 w-28" : "h-44 w-44"
        )}
      >
        {qrDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrDataUrl}
            alt={`QR code for ${tableLabel}`}
            className="h-full w-full object-contain"
          />
        ) : (
          <div
            aria-hidden="true"
            className="h-full w-full animate-pulse rounded bg-surface-container"
          />
        )}
      </div>

      {/* Table label */}
      <p
        className={cn(
          "mt-2.5 font-bold leading-tight text-on-surface",
          compact ? "text-headline-md" : "text-display-lg-mobile"
        )}
      >
        {tableLabel}
      </p>

      {/* Prompt */}
      <p
        className={cn(
          "mt-1 text-on-surface-variant",
          compact ? "text-label-sm font-normal" : "text-body-sm"
        )}
      >
        Scan to view menu &amp; order
      </p>

      {/* Bottom accent bar */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-1.5 bg-primary print:bg-[#F97316]"
      />
    </div>
  );
}
