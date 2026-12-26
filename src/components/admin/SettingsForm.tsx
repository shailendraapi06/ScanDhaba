"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ChevronRight, Globe, Loader2, Lock } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { updateSettingsAction } from "@/lib/admin/actions";
import { settingsSchema } from "@/lib/admin/validation";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { LogoUploadField } from "@/components/admin/LogoUploadField";
import { AccountCard } from "@/components/admin/AccountCard";
import type { RestaurantRow, RestaurantSettingsRow } from "@/types/database";

interface SettingsFormState {
  name: string;
  logo_url: string | null;
  phone: string;
  address: string;
  upi_id: string;
  online_payment_enabled: boolean;
  counter_payment_enabled: boolean;
  tax_enabled: boolean;
  tax_percent: string;
  prices_include_tax: boolean;
  service_charge_percent: string;
  accept_orders: boolean;
  require_approval: boolean;
  sound_alerts: boolean;
}

interface SettingsFormProps {
  restaurant: Pick<
    RestaurantRow,
    "id" | "name" | "slug" | "logo_url" | "phone" | "address"
  >;
  settings: RestaurantSettingsRow;
  email: string | null;
}

function buildInitialState(
  restaurant: SettingsFormProps["restaurant"],
  settings: RestaurantSettingsRow
): SettingsFormState {
  return {
    name: restaurant.name,
    logo_url: restaurant.logo_url,
    phone: restaurant.phone ?? "",
    address: restaurant.address ?? "",
    upi_id: settings.upi_id ?? "",
    online_payment_enabled: settings.online_payment_enabled,
    counter_payment_enabled: settings.counter_payment_enabled,
    tax_enabled: settings.tax_enabled,
    tax_percent: String(Number(settings.tax_percent)),
    prices_include_tax: settings.prices_include_tax,
    service_charge_percent: String(Number(settings.service_charge_percent)),
    accept_orders: settings.accept_orders,
    require_approval: settings.require_approval,
    sound_alerts: settings.sound_alerts,
  };
}

function parsePercent(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === "") return 0;
  return Number(trimmed);
}

function roundHalfUp(value: number): number {
  return Math.floor(value + 0.5 + 1e-9);
}

function buildBillingExample(
  taxEnabled: boolean,
  taxPercentRaw: string,
  pricesIncludeTax: boolean,
  servicePercentRaw: string
): string {
  const sampleSubtotal = 10000; // ₹100
  const taxPercent = Number.isFinite(parsePercent(taxPercentRaw))
    ? Math.max(0, Math.min(100, parsePercent(taxPercentRaw)))
    : 0;
  const servicePercent = Number.isFinite(parsePercent(servicePercentRaw))
    ? Math.max(0, Math.min(100, parsePercent(servicePercentRaw)))
    : 0;

  const servicePaise = roundHalfUp((sampleSubtotal * servicePercent) / 100);
  const servicePart =
    servicePercent > 0 ? ` + ${servicePercent}% service (${formatPaise(servicePaise)})` : "";

  if (!taxEnabled || taxPercent === 0) {
    const total = sampleSubtotal + servicePaise;
    if (servicePercent === 0) {
      return `Item ${formatPaise(sampleSubtotal)} with no tax added = customer pays ${formatPaise(total)}`;
    }
    return `Item ${formatPaise(sampleSubtotal)}${servicePart} = customer pays ${formatPaise(total)}`;
  }

  if (pricesIncludeTax) {
    const baseExTax = roundHalfUp(sampleSubtotal / (1 + taxPercent / 100));
    const includedTax = sampleSubtotal - baseExTax;
    const total = sampleSubtotal + servicePaise;
    return `Item ${formatPaise(sampleSubtotal)} already includes ${formatPaise(includedTax)} tax (${taxPercent}%)${servicePart} = customer pays ${formatPaise(total)}`;
  }

  const taxPaise = roundHalfUp((sampleSubtotal * taxPercent) / 100);
  const total = sampleSubtotal + taxPaise + servicePaise;
  return `Item ${formatPaise(sampleSubtotal)} with ${taxPercent}% tax added (${formatPaise(taxPaise)})${servicePart} = customer pays ${formatPaise(total)}`;
}

function stateToPayload(state: SettingsFormState) {
  return {
    name: state.name,
    logo_url: state.logo_url,
    phone: state.phone,
    address: state.address,
    upi_id: state.upi_id,
    online_payment_enabled: state.online_payment_enabled,
    counter_payment_enabled: state.counter_payment_enabled,
    tax_enabled: state.tax_enabled,
    tax_percent: parsePercent(state.tax_percent),
    prices_include_tax: state.prices_include_tax,
    service_charge_percent: parsePercent(state.service_charge_percent),
    accept_orders: state.accept_orders,
    require_approval: state.require_approval,
    sound_alerts: state.sound_alerts,
  };
}

export function SettingsForm({
  restaurant,
  settings,
  email,
}: SettingsFormProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const initial = useMemo(
    () => buildInitialState(restaurant, settings),
    [restaurant, settings]
  );

  const [savedSnapshot, setSavedSnapshot] = useState<string>(
    JSON.stringify(initial)
  );
  const [form, setForm] = useState<SettingsFormState>(initial);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isDirty = JSON.stringify(form) !== savedSnapshot;

  function update<K extends keyof SettingsFormState>(
    key: K,
    value: SettingsFormState[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFormError(null);
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const payload = stateToPayload(form);
    const parsed = settingsSchema.safeParse(payload);

    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!errors[key]) {
          errors[key] = issue.message;
        }
      }
      setFieldErrors(errors);
      const firstMessage =
        parsed.error.issues[0]?.message ??
        "Please fix the highlighted fields before saving.";
      setFormError(firstMessage);
      showToast(firstMessage, "error");
      return;
    }

    setSaving(true);
    try {
      const result = await updateSettingsAction(payload);

      if (!result.ok) {
        if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors);
        }
        setFormError(result.error);
        showToast(result.error, "error");
        return;
      }

      const normalizedSaved: SettingsFormState = {
        ...form,
        name: parsed.data.name,
        logo_url: parsed.data.logo_url,
        phone: parsed.data.phone ?? "",
        address: parsed.data.address ?? "",
        upi_id: parsed.data.upi_id ?? "",
        tax_percent: String(parsed.data.tax_percent),
        service_charge_percent: String(parsed.data.service_charge_percent),
      };
      setForm(normalizedSaved);
      setSavedSnapshot(JSON.stringify(normalizedSaved));
      showToast("Settings saved", "success");
      router.refresh();
    } catch {
      const msg =
        "Cannot connect right now. Please check your internet and try again.";
      setFormError(msg);
      showToast(msg, "error");
    } finally {
      setSaving(false);
    }
  }

  const billingExample = buildBillingExample(
    form.tax_enabled,
    form.tax_percent,
    form.prices_include_tax,
    form.service_charge_percent
  );

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      {/* Desktop header with primary Save Changes button */}
      <header className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-headline-lg font-bold text-on-surface">
              Settings
            </h1>
            {isDirty ? (
              <span className="rounded-full bg-warning-container px-2.5 py-0.5 text-label-sm font-semibold text-on-warning-container">
                Unsaved changes
              </span>
            ) : null}
          </div>
          <p className="text-body-sm text-on-surface-variant lg:text-body-md">
            Manage your restaurant details, payments, and ordering preferences.
          </p>
        </div>

        <button
          type="submit"
          form="settings-form"
          disabled={saving}
          className="hidden min-h-[48px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-8 text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60 lg:inline-flex"
        >
          {saving ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span>Saving…</span>
            </>
          ) : (
            <span>Save Changes</span>
          )}
        </button>
      </header>

      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md bg-error-container px-4 py-3 text-body-sm font-medium text-on-error-container"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      <form
        id="settings-form"
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 lg:gap-6"
      >
        {/* 1. Restaurant Profile */}
        <section className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
          <h2 className="text-headline-md font-bold text-on-surface">
            Restaurant Profile
          </h2>

          <label className="flex flex-col gap-1">
            <span className="text-label-md font-semibold text-on-surface">
              Restaurant Name
            </span>
            <Input
              type="text"
              maxLength={80}
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              disabled={saving}
              placeholder="e.g. Spice Garden"
              aria-invalid={Boolean(fieldErrors.name)}
              required
            />
            {fieldErrors.name ? (
              <span className="text-body-sm font-medium text-error">
                {fieldErrors.name}
              </span>
            ) : null}
          </label>

          <LogoUploadField
            restaurantId={restaurant.id}
            restaurantName={form.name || restaurant.name}
            logoUrl={form.logo_url}
            onChange={(url) => update("logo_url", url)}
            disabled={saving}
            error={fieldErrors.logo_url}
          />

          <label className="flex flex-col gap-1">
            <span className="text-label-md font-semibold text-on-surface">
              Phone Number{" "}
              <span className="font-normal text-on-surface-variant">
                (optional)
              </span>
            </span>
            <Input
              type="tel"
              maxLength={20}
              value={form.phone}
              onChange={(e) => update("phone", e.target.value)}
              disabled={saving}
              placeholder="+91 98765 43210"
              className="tabular-nums"
              aria-invalid={Boolean(fieldErrors.phone)}
            />
            {fieldErrors.phone ? (
              <span className="text-body-sm font-medium text-error">
                {fieldErrors.phone}
              </span>
            ) : null}
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-label-md font-semibold text-on-surface">
              Address{" "}
              <span className="font-normal text-on-surface-variant">
                (optional)
              </span>
            </span>
            <Input
              type="text"
              maxLength={200}
              value={form.address}
              onChange={(e) => update("address", e.target.value)}
              disabled={saving}
              placeholder="Shop no, street, area, city"
              aria-invalid={Boolean(fieldErrors.address)}
            />
            {fieldErrors.address ? (
              <span className="text-body-sm font-medium text-error">
                {fieldErrors.address}
              </span>
            ) : null}
          </label>

          <div className="flex flex-col gap-1">
            <span className="flex items-center gap-1.5 text-label-md font-semibold text-on-surface">
              <Lock className="h-3.5 w-3.5 text-on-surface-variant" aria-hidden="true" />
              <span>Menu URL Slug (read-only)</span>
            </span>
            <Input
              type="text"
              value={restaurant.slug}
              readOnly
              disabled
              aria-label="Menu URL slug"
            />
            <p className="text-body-sm text-on-surface-variant">
              Part of your customer QR link:{" "}
              <span className="font-mono text-on-surface">
                /r/{restaurant.slug}
              </span>
            </p>
          </div>
        </section>

        {/* 2. Payment Settings */}
        <section className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
          <h2 className="text-headline-md font-bold text-on-surface">
            Payment Settings
          </h2>

          <label className="flex flex-col gap-1">
            <span className="text-label-md font-semibold text-on-surface">
              Your UPI ID
            </span>
            <Input
              type="text"
              maxLength={60}
              value={form.upi_id}
              onChange={(e) => update("upi_id", e.target.value)}
              disabled={saving}
              placeholder="name@okicici"
              aria-invalid={Boolean(fieldErrors.upi_id)}
            />
            {fieldErrors.upi_id ? (
              <span className="text-body-sm font-medium text-error">
                {fieldErrors.upi_id}
              </span>
            ) : (
              <span className="text-body-sm text-on-surface-variant">
                Required when Online payment (UPI) is turned on.
              </span>
            )}
          </label>

          <div className="flex min-h-[48px] items-center justify-between gap-4">
            <label
              htmlFor="toggle-online-upi"
              className="cursor-pointer text-body-md font-medium text-on-surface"
            >
              Online payment (UPI)
            </label>
            <Switch
              id="toggle-online-upi"
              checked={form.online_payment_enabled}
              onCheckedChange={(checked) => {
                update("online_payment_enabled", checked);
                if (fieldErrors.counter_payment_enabled) {
                  setFieldErrors((prev) => {
                    const next = { ...prev };
                    delete next.counter_payment_enabled;
                    return next;
                  });
                }
              }}
              disabled={saving}
            />
          </div>

          <div className="flex min-h-[48px] items-center justify-between gap-4">
            <label
              htmlFor="toggle-counter-pay"
              className="cursor-pointer text-body-md font-medium text-on-surface"
            >
              Pay at counter
            </label>
            <Switch
              id="toggle-counter-pay"
              checked={form.counter_payment_enabled}
              onCheckedChange={(checked) =>
                update("counter_payment_enabled", checked)
              }
              disabled={saving}
            />
          </div>

          {fieldErrors.counter_payment_enabled ? (
            <p role="alert" className="text-body-sm font-medium text-error">
              {fieldErrors.counter_payment_enabled}
            </p>
          ) : null}
        </section>

        {/* 3. Billing */}
        <section className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
          <h2 className="text-headline-md font-bold text-on-surface">Billing</h2>

          <div className="flex min-h-[48px] items-center justify-between gap-4">
            <label
              htmlFor="toggle-tax"
              className="cursor-pointer text-body-md font-medium text-on-surface"
            >
              Add tax
            </label>
            <Switch
              id="toggle-tax"
              checked={form.tax_enabled}
              onCheckedChange={(checked) => update("tax_enabled", checked)}
              disabled={saving}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-label-md font-semibold text-on-surface">
                Tax (%)
              </span>
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="0.01"
                value={form.tax_percent}
                onChange={(e) => update("tax_percent", e.target.value)}
                disabled={saving || !form.tax_enabled}
                className="tabular-nums"
                aria-invalid={Boolean(fieldErrors.tax_percent)}
              />
              {fieldErrors.tax_percent ? (
                <span className="text-body-sm font-medium text-error">
                  {fieldErrors.tax_percent}
                </span>
              ) : null}
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-label-md font-semibold text-on-surface">
                Service Charge (%)
              </span>
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="0.01"
                value={form.service_charge_percent}
                onChange={(e) =>
                  update("service_charge_percent", e.target.value)
                }
                disabled={saving}
                className="tabular-nums"
                aria-invalid={Boolean(fieldErrors.service_charge_percent)}
              />
              {fieldErrors.service_charge_percent ? (
                <span className="text-body-sm font-medium text-error">
                  {fieldErrors.service_charge_percent}
                </span>
              ) : (
                <span className="text-body-sm text-on-surface-variant">
                  0 means no service charge.
                </span>
              )}
            </label>
          </div>

          <div className="flex min-h-[48px] items-center justify-between gap-4">
            <label
              htmlFor="toggle-prices-include-tax"
              className={
                form.tax_enabled
                  ? "cursor-pointer text-body-md font-medium text-on-surface"
                  : "text-body-md font-medium text-on-surface-variant"
              }
            >
              Menu prices already include tax
            </label>
            <Switch
              id="toggle-prices-include-tax"
              checked={form.prices_include_tax}
              onCheckedChange={(checked) =>
                update("prices_include_tax", checked)
              }
              disabled={saving || !form.tax_enabled}
            />
          </div>

          <p className="rounded-md bg-surface-container px-3.5 py-2.5 text-body-sm text-on-surface-variant">
            {billingExample}
          </p>
        </section>

        {/* 4. Ordering & Alerts */}
        <section className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
          <h2 className="text-headline-md font-bold text-on-surface">
            Ordering &amp; Alerts
          </h2>

          <div className="flex min-h-[48px] items-center justify-between gap-4">
            <div>
              <label
                htmlFor="toggle-accept-orders"
                className="cursor-pointer text-body-md font-medium text-on-surface"
              >
                Accept orders
              </label>
              <p className="text-body-sm text-on-surface-variant">
                Turn off to pause ordering. Customers can still see the menu.
              </p>
            </div>
            <Switch
              id="toggle-accept-orders"
              variant="success"
              checked={form.accept_orders}
              onCheckedChange={(checked) => update("accept_orders", checked)}
              disabled={saving}
            />
          </div>

          <div className="flex min-h-[48px] items-center justify-between gap-4">
            <div>
              <label
                htmlFor="toggle-require-approval"
                className="cursor-pointer text-body-md font-medium text-on-surface"
              >
                Staff approves new orders first
              </label>
              <p className="text-body-sm text-on-surface-variant">
                Orders wait for staff confirmation before kitchen sees them.
              </p>
            </div>
            <Switch
              id="toggle-require-approval"
              checked={form.require_approval}
              onCheckedChange={(checked) => update("require_approval", checked)}
              disabled={saving}
            />
          </div>

          <div className="flex min-h-[48px] items-center justify-between gap-4">
            <label
              htmlFor="toggle-sound-alerts"
              className="cursor-pointer text-body-md font-medium text-on-surface"
            >
              Sound alert for new orders
            </label>
            <Switch
              id="toggle-sound-alerts"
              checked={form.sound_alerts}
              onCheckedChange={(checked) => update("sound_alerts", checked)}
              disabled={saving}
            />
          </div>
        </section>

        {/* Phone sticky Save Changes button (above bottom nav) */}
        <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-10 -mx-4 border-t border-outline-variant bg-surface-admin/95 px-4 py-3 backdrop-blur-sm lg:hidden">
          <button
            type="submit"
            disabled={saving}
            className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-primary text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Saving…</span>
              </>
            ) : (
              <span>Save Changes</span>
            )}
          </button>
        </div>
      </form>

      {/* 5. Restaurant Page editor link + Account */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 lg:gap-6">
        <Link
          href="/admin/settings/restaurant-page"
          className="flex min-h-[88px] items-center justify-between gap-4 rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm transition-colors hover:border-primary hover:bg-primary-container/20"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-primary-container text-on-primary-container">
              <Globe className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-0.5">
              <h2 className="text-headline-md font-bold text-on-surface">
                Restaurant Page
              </h2>
              <p className="text-body-sm text-on-surface-variant">
                Edit your website page, timings, gallery, public menu and bill
                details.
              </p>
            </div>
          </div>
          <ChevronRight
            className="h-5 w-5 shrink-0 text-on-surface-variant"
            aria-hidden="true"
          />
        </Link>

        <AccountCard
          restaurantName={form.name || restaurant.name}
          email={email}
        />
      </div>
    </div>
  );
}
