import Link from "next/link";
import { QrCode, UtensilsCrossed } from "lucide-react";
import { BrandMark } from "@/components/public/BrandMark";

/**
 * Friendly "not set up yet" state when DEFAULT_RESTAURANT_SLUG is missing or inactive.
 * Matches Stitch demo_dhaba_not_set_up_yet_phone.
 */
export function WebsiteNotSetUpView() {
  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-[420px] flex-col items-center justify-center gap-6 bg-[#FAFAF9] px-6 py-12 text-center">
      <BrandMark name="ScanDhaba" size={48} />
      <div className="flex max-w-[300px] flex-col gap-2">
        <h1 className="text-[22px] font-bold leading-[28px] tracking-[-0.01em] text-[#1F2937]">
          This website is not set up yet
        </h1>
        <p className="text-[16px] font-normal leading-[24px] text-[#6A717E]">
          The restaurant owner hasn&apos;t finished publishing this page. Please check back soon.
        </p>
      </div>
    </main>
  );
}

interface MenuUnavailableViewProps {
  restaurantName: string;
  logoUrl?: string | null;
  showHomeButton?: boolean;
}

/**
 * Friendly menu-disabled screen matching Stitch demo_dhaba_menu_unavailable_phone.
 */
export function MenuUnavailableView({
  restaurantName,
  logoUrl = null,
  showHomeButton = true,
}: MenuUnavailableViewProps) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#FAFAF9]">
      <header className="border-b border-[#E7E5E4] bg-[#FAFAF9]">
        <div className="mx-auto flex h-[64px] max-w-[1200px] items-center px-4 md:h-[76px] md:px-8">
          <Link href="/" className="flex min-h-[44px] items-center gap-2">
            <BrandMark name={restaurantName} logoUrl={logoUrl} size={28} />
            <span className="text-[18px] font-semibold tracking-[-0.01em] text-[#1F2937]">
              {restaurantName}
            </span>
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col items-center justify-center gap-6 px-6 py-12 text-center">
        <div className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-[#FFF1E6]">
          <UtensilsCrossed
            className="h-[34px] w-[34px] text-[#C2410C]"
            aria-hidden="true"
          />
        </div>

        <div className="flex max-w-[300px] flex-col gap-2">
          <h1 className="text-[22px] font-bold leading-[28px] tracking-[-0.01em] text-[#1F2937]">
            Our menu is not available online right now
          </h1>
          <p className="text-[16px] font-normal leading-[24px] text-[#6A717E]">
            Please scan the QR code on your table or ask our staff.
          </p>
        </div>

        {showHomeButton ? (
          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center justify-center rounded-[12px] bg-[#F97316] px-8 py-2 text-[15px] font-semibold text-[#1F2937] shadow-sm transition-opacity hover:opacity-90 active:scale-[0.98]"
          >
            Back to home
          </Link>
        ) : null}
      </main>
    </div>
  );
}

interface ScanTableOnlyViewProps {
  restaurantName: string;
  logoUrl?: string | null;
}

/**
 * Minimal page shown when both landing_enabled and public_menu_enabled are false.
 */
export function ScanTableOnlyView({
  restaurantName,
  logoUrl = null,
}: ScanTableOnlyViewProps) {
  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-[420px] flex-col items-center justify-center gap-6 bg-[#FAFAF9] px-6 py-12 text-center">
      <BrandMark name={restaurantName} logoUrl={logoUrl} size={48} />
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF1E6]">
        <QrCode className="h-7 w-7 text-[#C2410C]" aria-hidden="true" />
      </div>
      <div className="flex max-w-[300px] flex-col gap-2">
        <h1 className="text-[22px] font-bold leading-[28px] tracking-[-0.01em] text-[#1F2937]">
          {restaurantName}
        </h1>
        <p className="text-[16px] font-normal leading-[24px] text-[#6A717E]">
          Scan the QR code on your table to order.
        </p>
      </div>
    </main>
  );
}
