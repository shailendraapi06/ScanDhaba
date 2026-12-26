"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckCircle2,
  ClipboardList,
  History,
  LogOut,
  PauseCircle,
  QrCode,
  Settings,
  UtensilsCrossed,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/lib/admin/actions";
import type { AdminRestaurant } from "@/lib/admin/getAdminContext";

const NAV_ITEMS = [
  { href: "/admin", label: "Orders", icon: ClipboardList, exact: true },
  { href: "/admin/history", label: "History", icon: History, exact: false },
  { href: "/admin/menu", label: "Menu", icon: UtensilsCrossed, exact: false },
  { href: "/admin/qr", label: "QR Codes", icon: QrCode, exact: false },
  { href: "/admin/settings", label: "Settings", icon: Settings, exact: false },
] as const;

interface AdminNavProps {
  restaurant: AdminRestaurant;
  acceptOrders: boolean;
}

function RestaurantAvatar({
  name,
  logoUrl,
}: {
  name: string;
  logoUrl: string | null;
}) {
  if (logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoUrl}
        alt={`${name} logo`}
        className="h-10 w-10 shrink-0 rounded-md border border-outline-variant bg-surface-card object-cover"
      />
    );
  }

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary text-on-primary">
      <UtensilsCrossed className="h-6 w-6" aria-hidden="true" />
    </div>
  );
}

export function AdminNav({ restaurant, acceptOrders }: AdminNavProps) {
  const pathname = usePathname();

  function isActive(href: string, exact: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <>
      {/* Desktop slim left sidebar (lg and up) */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between border-r border-outline-variant bg-surface-card p-4 print:hidden lg:flex">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2.5 px-1 pt-1">
            <RestaurantAvatar
              name={restaurant.name}
              logoUrl={restaurant.logo_url}
            />
            <div className="min-w-0">
              <p className="truncate text-headline-md font-bold leading-tight text-on-surface">
                ScanDhaba
              </p>
              <p className="truncate text-body-sm text-on-surface-variant">
                {restaurant.name}
              </p>
            </div>
          </div>

          <nav aria-label="Main navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-[48px] items-center gap-2.5 rounded-md px-4 text-label-lg font-semibold transition-colors",
                    active
                      ? "bg-primary-container text-on-primary-container-admin"
                      : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                  )}
                >
                  <Icon
                    className="h-[22px] w-[22px] shrink-0"
                    strokeWidth={active ? 2.4 : 2}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2">
          <div
            className={cn(
              "flex items-center gap-2 rounded-md px-3.5 py-2.5 text-label-md font-semibold",
              acceptOrders
                ? "bg-success-container/60 text-on-success-container"
                : "bg-warning-container text-on-warning-container"
            )}
          >
            {acceptOrders ? (
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            ) : (
              <PauseCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            )}
            <span>{acceptOrders ? "Accepting Orders" : "Orders Paused"}</span>
          </div>

          <form action={logoutAction}>
            <button
              type="submit"
              className="flex min-h-[48px] w-full cursor-pointer items-center gap-2.5 rounded-md px-4 text-label-md font-semibold text-on-surface-variant transition-colors hover:bg-error-container/60 hover:text-on-error-container"
            >
              <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Phone top bar */}
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-outline-variant bg-surface-card px-4 py-2 print:hidden lg:hidden">
        <RestaurantAvatar
          name={restaurant.name}
          logoUrl={restaurant.logo_url}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-headline-md font-bold leading-tight text-on-surface">
            {restaurant.name}
          </p>
          <p className="truncate text-body-sm text-on-surface-variant">
            ScanDhaba Admin
          </p>
        </div>
      </header>

      {/* Phone fixed bottom navigation with safe-area padding */}
      <nav
        aria-label="Main navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-outline-variant bg-surface-card pb-[env(safe-area-inset-bottom)] print:hidden lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-[64px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-label-sm font-semibold transition-colors",
                active
                  ? "bg-primary-container/50 text-on-primary-container-admin"
                  : "text-on-surface-variant hover:text-on-surface"
              )}
            >
              <Icon
                className="h-6 w-6 shrink-0"
                strokeWidth={active ? 2.4 : 2}
                aria-hidden="true"
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
