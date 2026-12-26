"use client";

import { Switch } from "@/components/ui/switch";

interface PublicMenuCardProps {
  landingEnabled: boolean;
  publicMenuEnabled: boolean;
  publicMenuShowPrices: boolean;
  publicMenuHideUnavailable: boolean;
  disabled?: boolean;
  onChange: (
    field:
      | "landing_enabled"
      | "public_menu_enabled"
      | "public_menu_show_prices"
      | "public_menu_hide_unavailable",
    value: boolean
  ) => void;
}

export function PublicMenuCard({
  landingEnabled,
  publicMenuEnabled,
  publicMenuShowPrices,
  publicMenuHideUnavailable,
  disabled = false,
  onChange,
}: PublicMenuCardProps) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
      <h2 className="text-headline-md font-bold text-on-surface">
        Website &amp; Public Menu
      </h2>

      <div className="flex min-h-[48px] items-center justify-between gap-4">
        <div>
          <label
            htmlFor="toggle-landing-enabled"
            className="cursor-pointer text-body-md font-medium text-on-surface"
          >
            Landing page
          </label>
          <p className="text-body-sm text-on-surface-variant">
            Show your restaurant&apos;s home page at /. If off, visitors go to
            the public menu.
          </p>
        </div>
        <Switch
          id="toggle-landing-enabled"
          variant="success"
          checked={landingEnabled}
          onCheckedChange={(checked) => onChange("landing_enabled", checked)}
          disabled={disabled}
        />
      </div>

      <div className="flex min-h-[48px] items-center justify-between gap-4 border-t border-outline-variant pt-4">
        <div>
          <label
            htmlFor="toggle-public-menu"
            className="cursor-pointer text-body-md font-medium text-on-surface"
          >
            Public menu
          </label>
          <p className="text-body-sm text-on-surface-variant">
            Allow anyone to browse your read-only menu online at /menu.
          </p>
        </div>
        <Switch
          id="toggle-public-menu"
          variant="success"
          checked={publicMenuEnabled}
          onCheckedChange={(checked) => onChange("public_menu_enabled", checked)}
          disabled={disabled}
        />
      </div>

      <div className="flex min-h-[48px] items-center justify-between gap-4">
        <div>
          <label
            htmlFor="toggle-show-prices"
            className="cursor-pointer text-body-md font-medium text-on-surface"
          >
            Show prices on public menu
          </label>
          <p className="text-body-sm text-on-surface-variant">
            Table QR ordering always shows prices regardless of this setting.
          </p>
        </div>
        <Switch
          id="toggle-show-prices"
          checked={publicMenuShowPrices}
          onCheckedChange={(checked) =>
            onChange("public_menu_show_prices", checked)
          }
          disabled={disabled}
        />
      </div>

      <div className="flex min-h-[48px] items-center justify-between gap-4">
        <div>
          <label
            htmlFor="toggle-hide-unavailable"
            className="cursor-pointer text-body-md font-medium text-on-surface"
          >
            Hide out-of-stock items on public menu
          </label>
          <p className="text-body-sm text-on-surface-variant">
            When off, sold-out dishes remain visible with an Out of stock label.
          </p>
        </div>
        <Switch
          id="toggle-hide-unavailable"
          checked={publicMenuHideUnavailable}
          onCheckedChange={(checked) =>
            onChange("public_menu_hide_unavailable", checked)
          }
          disabled={disabled}
        />
      </div>
    </section>
  );
}
