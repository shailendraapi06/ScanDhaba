import type { ReactNode } from "react";

/**
 * Isolated public website shell for /, /menu, and /privacy.
 * Completely separate from the admin and QR customer layouts.
 */
export default function PublicSiteLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="min-h-[100dvh] bg-[#FAFAF9] font-sans text-[#1F2937] antialiased">
      {children}
    </div>
  );
}
