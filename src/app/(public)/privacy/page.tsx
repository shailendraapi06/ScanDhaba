// Review this text with a legal professional before launch.

import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/public/BrandMark";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How ScanDhaba handles table ordering information.",
};

async function getCopyrightYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export default async function PrivacyPage() {
  const year = await getCopyrightYear();

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#FAFAF9] text-[#1F2937]">
      <header className="border-b border-[#E7E5E4] bg-white">
        <div className="mx-auto flex h-[64px] max-w-[1200px] items-center justify-between px-4 md:h-[76px] md:px-8">
          <div className="flex items-center gap-1 md:gap-2">
            <Link
              href="/"
              aria-label="Back to ScanDhaba home"
              className="-ml-2 inline-flex h-[48px] w-[48px] items-center justify-center rounded-[12px] text-[#1F2937] transition-colors hover:bg-[#F5F5F4] md:hidden"
            >
              <ArrowLeft className="h-[22px] w-[22px]" aria-hidden="true" />
            </Link>
            <Link href="/" className="flex min-h-[44px] items-center gap-2">
              <BrandMark name="ScanDhaba" size={28} />
              <span className="text-[18px] font-semibold tracking-[-0.01em] text-[#1F2937]">
                ScanDhaba
              </span>
            </Link>
          </div>
          <Link
            href="/"
            className="hidden text-[14px] font-medium text-[#6A717E] transition-colors hover:text-[#C2410C] md:inline-flex"
          >
            Back to home
          </Link>
        </div>
      </header>

      <main className="flex-1 px-4 py-8 md:px-8 md:py-16">
        <article className="mx-auto flex max-w-[680px] flex-col gap-8">
          <div className="flex flex-col gap-2">
            <h1 className="text-[30px] font-bold leading-[36px] tracking-[-0.02em] text-[#1F2937] md:text-[36px] md:leading-[42px]">
              Privacy Notice
            </h1>
            <p className="text-[13px] font-medium text-[#6A717E]">ScanDhaba</p>
          </div>

          <section className="flex flex-col gap-3">
            <h2 className="text-[22px] font-bold leading-[28px] tracking-[-0.01em] text-[#1F2937]">
              What we store
            </h2>
            <p className="text-[16px] font-normal leading-[24px] text-[#6A717E]">
              When you scan a table QR code and place an order, ScanDhaba stores
              only what the restaurant needs to prepare and settle your meal:
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-[16px] leading-[24px] text-[#6A717E]">
              <li>Your table number / label.</li>
              <li>The items you order, quantities, and any cooking notes you add.</li>
              <li>
                Your name and phone number,{" "}
                <strong className="font-semibold text-[#1F2937]">only</strong> if
                you choose to enter them when placing an order.
              </li>
              <li>
                The order status and payment status (for example unpaid, pending
                verification, or paid). We never collect or store your card details,
                UPI PIN, or bank password.
              </li>
            </ul>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-[22px] font-bold leading-[28px] tracking-[-0.01em] text-[#1F2937]">
              Why we store it
            </h2>
            <p className="text-[16px] font-normal leading-[24px] text-[#6A717E]">
              We use this information solely to send your order to the restaurant
              kitchen, show your live order status and running bill, help staff
              verify payments, and keep accurate restaurant order records.
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-[22px] font-bold leading-[28px] tracking-[-0.01em] text-[#1F2937]">
              No accounts, no tracking cookies
            </h2>
            <p className="text-[16px] font-normal leading-[24px] text-[#6A717E]">
              Customers do not need to create an account or sign in. We do not use
              advertising cookies, analytics trackers, or cross-site tracking. Your
              browser&apos;s local storage is used only on your phone to remember
              your cart and the table QR link while you dine.
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-[22px] font-bold leading-[28px] tracking-[-0.01em] text-[#1F2937]">
              Temporary spam protection
            </h2>
            <p className="text-[16px] font-normal leading-[24px] text-[#6A717E]">
              To protect restaurants from accidental double-taps or spam, our server
              stores short-lived hashed rate-limit counters. Your raw IP address and
              table QR token are never stored in these counters.
            </p>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-[22px] font-bold leading-[28px] tracking-[-0.01em] text-[#1F2937]">
              Contact the restaurant
            </h2>
            <p className="text-[16px] font-normal leading-[24px] text-[#6A717E]">
              If you have a question about your order or want optional contact
              details removed, please ask the restaurant staff directly or contact:
            </p>
            <p className="rounded-[12px] border border-[#E7E5E4] bg-white px-4 py-3 text-[15px] text-[#1F2937]">
              [Restaurant Owner Name / Email / Phone — update before launch]
            </p>
          </section>
        </article>
      </main>

      <footer className="border-t border-[#E7E5E4] bg-white">
        <div className="mx-auto flex max-w-[680px] items-center justify-between px-4 py-6 md:px-8">
          <span className="text-[13px] font-medium text-[#6A717E]">
            © {year} ScanDhaba
          </span>
          <Link
            href="/"
            className="text-[13px] font-medium text-[#C2410C] hover:underline"
          >
            Back to ScanDhaba
          </Link>
        </div>
      </footer>
    </div>
  );
}
