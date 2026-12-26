"use client";

import { useState } from "react";
import { QrCode, X } from "lucide-react";

interface QrOrderBannerProps {
  dismissible?: boolean;
  fullBleed?: boolean;
}

/**
 * Calm information-only banner explaining table QR ordering (no buttons or actions).
 */
export function QrOrderBanner({
  dismissible = false,
  fullBleed = false,
}: QrOrderBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  if (fullBleed) {
    return (
      <section className="border-y border-[#E7E5E4] bg-[#FFF1E6]">
        <div className="mx-auto flex max-w-[1200px] items-center gap-4 px-4 py-4 md:justify-center md:px-8">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-white shadow-sm">
            <QrCode className="h-[22px] w-[22px] text-[#C2410C]" aria-hidden="true" />
          </div>
          <p className="text-[14px] font-medium leading-[20px] text-[#9A3412] md:text-[16px] md:font-normal md:leading-[24px]">
            Dining with us? Scan the QR code on your table to order.
          </p>
        </div>
      </section>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-[16px] border border-[#E7E5E4] bg-[#FFF1E6] px-4 py-3 md:gap-4 md:px-6 md:py-4">
      <div className="flex items-center gap-3 md:gap-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-white shadow-sm md:h-10 md:w-10 md:rounded-[12px]">
          <QrCode
            className="h-5 w-5 text-[#C2410C] md:h-[22px] md:w-[22px]"
            aria-hidden="true"
          />
        </div>
        <p className="text-[13px] font-medium leading-[18px] text-[#9A3412] md:text-[16px] md:font-normal md:leading-[24px]">
          Dining with us? Scan the QR code on your table to order.
        </p>
      </div>
      {dismissible ? (
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss table ordering note"
          className="-mr-2 inline-flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-[#9A3412] transition-colors hover:bg-white/60"
        >
          <X className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
