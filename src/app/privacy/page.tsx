// Review this text with a legal professional before launch.

import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How ScanDhaba handles table ordering information.",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[640px] flex-col gap-6 bg-surface px-5 py-10 text-on-surface">
      <header className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary font-headline text-lg font-bold text-on-primary shadow-sm">
          S
        </div>
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">
            Privacy Notice
          </h1>
          <p className="text-body-md text-on-surface-variant">ScanDhaba</p>
        </div>
      </header>

      <section className="flex flex-col gap-3 rounded-lg bg-surface-card p-5 shadow-[0_2px_10px_rgba(31,41,55,0.06)]">
        <h2 className="font-headline text-title-md text-on-surface">
          What we store
        </h2>
        <p className="text-body-md text-on-surface-variant">
          When you scan a table QR code and place an order, ScanDhaba stores
          only what the restaurant needs to prepare and settle your meal:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-body-md text-on-surface-variant">
          <li>Your table number / label.</li>
          <li>The items you order, quantities, and any cooking notes you add.</li>
          <li>
            Your name and phone number,{" "}
            <strong className="font-semibold text-on-surface">only</strong> if
            you choose to enter them when placing an order.
          </li>
          <li>
            The order status and payment status (for example unpaid, pending
            verification, or paid). We never collect or store your card details,
            UPI PIN, or bank password.
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-3 rounded-lg bg-surface-card p-5 shadow-[0_2px_10px_rgba(31,41,55,0.06)]">
        <h2 className="font-headline text-title-md text-on-surface">
          Why we store it
        </h2>
        <p className="text-body-md text-on-surface-variant">
          We use this information solely to send your order to the restaurant
          kitchen, show your live order status and running bill, help staff
          verify payments, and keep accurate restaurant order records.
        </p>
      </section>

      <section className="flex flex-col gap-3 rounded-lg bg-surface-card p-5 shadow-[0_2px_10px_rgba(31,41,55,0.06)]">
        <h2 className="font-headline text-title-md text-on-surface">
          No accounts, no tracking cookies
        </h2>
        <p className="text-body-md text-on-surface-variant">
          Customers do not need to create an account or sign in. We do not use
          advertising cookies, analytics trackers, or cross-site tracking. Your
          browser&apos;s local storage is used only on your phone to remember
          your cart and the table QR link while you dine.
        </p>
      </section>

      <section className="flex flex-col gap-3 rounded-lg bg-surface-card p-5 shadow-[0_2px_10px_rgba(31,41,55,0.06)]">
        <h2 className="font-headline text-title-md text-on-surface">
          Temporary spam protection
        </h2>
        <p className="text-body-md text-on-surface-variant">
          To protect restaurants from accidental double-taps or spam, our server
          stores short-lived hashed rate-limit counters. Your raw IP address and
          table QR token are never stored in these counters.
        </p>
      </section>

      <section className="flex flex-col gap-3 rounded-lg bg-surface-card p-5 shadow-[0_2px_10px_rgba(31,41,55,0.06)]">
        <h2 className="font-headline text-title-md text-on-surface">
          Contact the restaurant
        </h2>
        <p className="text-body-md text-on-surface-variant">
          If you have a question about your order or want optional contact
          details removed, please ask the restaurant staff directly or contact:
        </p>
        <p className="rounded-md bg-surface px-3 py-2 text-body-md text-on-surface">
          [Restaurant Owner Name / Email / Phone — update before launch]
        </p>
      </section>

      <footer className="pt-2 text-center">
        <Link
          href="/"
          className="inline-flex min-h-[48px] items-center justify-center rounded-md border border-outline bg-surface-card px-5 text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container"
        >
          Back to ScanDhaba
        </Link>
      </footer>
    </main>
  );
}
