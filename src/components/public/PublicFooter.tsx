import Link from "next/link";
import { BrandMark } from "@/components/public/BrandMark";

interface PublicFooterProps {
  restaurantName: string;
  logoUrl?: string | null;
  address?: string | null;
  fssai?: string | null;
  showMenuLink?: boolean;
  showHomeLink?: boolean;
  compact?: boolean;
  year?: number;
}

export function PublicFooter({
  restaurantName,
  logoUrl = null,
  address = null,
  fssai = null,
  showMenuLink = false,
  showHomeLink = false,
  compact = false,
  year,
}: PublicFooterProps) {
  const copyrightLabel = year ? `© ${year} ` : "© ";

  if (compact) {
    return (
      <footer className="border-t border-[#E7E5E4] bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between md:px-8">
          <div className="flex flex-col gap-1">
            <span className="text-[13px] font-medium leading-[18px] text-[#6A717E]">
              {copyrightLabel}
              {restaurantName}
              {address ? ` · ${address}` : ""}
            </span>
            {fssai ? (
              <span className="text-[12px] font-medium tabular-nums text-[#6A717E]">
                FSSAI Lic. No. {fssai}
              </span>
            ) : null}
          </div>
          <nav aria-label="Footer navigation" className="flex items-center gap-6">
            {showHomeLink ? (
              <Link
                href="/"
                className="text-[13px] font-medium text-[#6A717E] transition-colors hover:text-[#C2410C]"
              >
                Home
              </Link>
            ) : null}
            <Link
              href="/privacy"
              className="text-[13px] font-medium text-[#6A717E] transition-colors hover:text-[#C2410C]"
            >
              Privacy
            </Link>
          </nav>
        </div>
      </footer>
    );
  }

  return (
    <footer className="border-t border-[#E7E5E4] bg-white">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-8 md:flex-row md:items-center md:justify-between md:gap-8 md:px-8 md:py-12">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <BrandMark name={restaurantName} logoUrl={logoUrl} size={24} />
            <span className="text-[18px] font-semibold tracking-[-0.01em] text-[#1F2937]">
              {restaurantName}
            </span>
          </div>
          {address ? (
            <p className="text-[14px] font-medium leading-[20px] text-[#6A717E]">
              {address}
            </p>
          ) : null}
        </div>

        <nav aria-label="Footer navigation" className="flex items-center gap-6 md:gap-8">
          {showMenuLink ? (
            <Link
              href="/menu"
              className="inline-flex min-h-[44px] items-center text-[14px] font-medium text-[#1F2937] transition-colors hover:text-[#C2410C]"
            >
              Menu
            </Link>
          ) : null}
          <Link
            href="/privacy"
            className="inline-flex min-h-[44px] items-center text-[14px] font-medium text-[#1F2937] transition-colors hover:text-[#C2410C]"
          >
            Privacy
          </Link>
        </nav>

        <div className="flex flex-col gap-1 border-t border-[#E7E5E4] pt-3 md:items-end md:border-t-0 md:pt-0">
          {fssai ? (
            <p className="text-[13px] font-medium leading-[18px] tabular-nums text-[#6A717E]">
              FSSAI Lic. No. {fssai}
            </p>
          ) : null}
          <p className="text-[13px] font-medium leading-[18px] text-[#6A717E]">
            {copyrightLabel}
            {restaurantName}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
