"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, ExternalLink, Loader2 } from "lucide-react";
import {
  normalizeDbTime,
  restaurantPageSchema,
  WEEKDAYS,
} from "@/lib/validation/restaurantPage";
import { saveRestaurantPage } from "@/app/admin/(panel)/settings/restaurant-page/actions";
import { useToast } from "@/components/ui/toast";
import { BasicsCard } from "@/components/admin/restaurant-page/BasicsCard";
import { ContactCard } from "@/components/admin/restaurant-page/ContactCard";
import {
  TimingsCard,
  type DayTimingFormRow,
  type TimingsFormState,
} from "@/components/admin/restaurant-page/TimingsCard";
import { GalleryCard } from "@/components/admin/restaurant-page/GalleryCard";
import { PublicMenuCard } from "@/components/admin/restaurant-page/PublicMenuCard";
import { BillDetailsCard } from "@/components/admin/restaurant-page/BillDetailsCard";
import { BusinessDayCard } from "@/components/admin/restaurant-page/BusinessDayCard";
import type {
  RestaurantGalleryRow,
  RestaurantProfileRow,
  RestaurantRow,
  RestaurantTimings,
  TaxLabel,
  WeekdayKey,
} from "@/types/database";

interface EditorFormState {
  tagline: string;
  about: string;
  features: string[];
  phone: string;
  address: string;
  whatsapp: string;
  map_url: string;
  instagram_url: string;
  facebook_url: string;
  hasTimings: boolean;
  timings: TimingsFormState;
  public_menu_enabled: boolean;
  public_menu_show_prices: boolean;
  public_menu_hide_unavailable: boolean;
  landing_enabled: boolean;
  bill_prefix: string;
  gstin: string;
  fssai: string;
  tax_label: TaxLabel;
  show_gst_split: boolean;
  bill_footer: string;
  business_day_start: string;
}

const DEFAULT_DAY_ROW: DayTimingFormRow = {
  closed: false,
  open: "10:00",
  close: "22:00",
};

function buildDefaultTimings(): TimingsFormState {
  return {
    mon: { ...DEFAULT_DAY_ROW },
    tue: { ...DEFAULT_DAY_ROW },
    wed: { ...DEFAULT_DAY_ROW },
    thu: { ...DEFAULT_DAY_ROW },
    fri: { ...DEFAULT_DAY_ROW },
    sat: { ...DEFAULT_DAY_ROW },
    sun: { ...DEFAULT_DAY_ROW },
  };
}

function buildInitialState(
  restaurant: Pick<RestaurantRow, "phone" | "address">,
  profile: RestaurantProfileRow
): EditorFormState {
  const rawTimings = (profile.timings ?? {}) as RestaurantTimings;
  const hasTimings = Object.keys(rawTimings).length > 0;
  const timings = buildDefaultTimings();

  for (const { key } of WEEKDAYS) {
    const entry = rawTimings[key];
    if (!entry) continue;
    if ("closed" in entry && entry.closed) {
      timings[key] = { closed: true, open: "10:00", close: "22:00" };
    } else if ("open" in entry && "close" in entry) {
      timings[key] = {
        closed: false,
        open: entry.open,
        close: entry.close,
      };
    }
  }

  return {
    tagline: profile.tagline ?? "",
    about: profile.about ?? "",
    features: Array.isArray(profile.features) ? profile.features : [],
    phone: restaurant.phone ?? "",
    address: restaurant.address ?? "",
    whatsapp: profile.whatsapp ?? "",
    map_url: profile.map_url ?? "",
    instagram_url: profile.instagram_url ?? "",
    facebook_url: profile.facebook_url ?? "",
    hasTimings,
    timings,
    public_menu_enabled: profile.public_menu_enabled,
    public_menu_show_prices: profile.public_menu_show_prices,
    public_menu_hide_unavailable: profile.public_menu_hide_unavailable,
    landing_enabled: profile.landing_enabled,
    bill_prefix: profile.bill_prefix,
    gstin: profile.gstin ?? "",
    fssai: profile.fssai ?? "",
    tax_label: profile.tax_label,
    show_gst_split: profile.show_gst_split,
    bill_footer: profile.bill_footer ?? "",
    business_day_start: normalizeDbTime(profile.business_day_start),
  };
}

function stateToPayload(state: EditorFormState) {
  const timingsPayload: RestaurantTimings = {};
  if (state.hasTimings) {
    for (const { key } of WEEKDAYS) {
      const row = state.timings[key];
      timingsPayload[key] = row.closed
        ? { closed: true }
        : { open: row.open, close: row.close };
    }
  }

  return {
    tagline: state.tagline,
    about: state.about,
    features: state.features,
    phone: state.phone,
    address: state.address,
    whatsapp: state.whatsapp,
    map_url: state.map_url,
    instagram_url: state.instagram_url,
    facebook_url: state.facebook_url,
    timings: timingsPayload,
    public_menu_enabled: state.public_menu_enabled,
    public_menu_show_prices: state.public_menu_show_prices,
    public_menu_hide_unavailable: state.public_menu_hide_unavailable,
    landing_enabled: state.landing_enabled,
    bill_prefix: state.bill_prefix,
    gstin: state.gstin,
    fssai: state.fssai,
    tax_label: state.tax_label,
    show_gst_split: state.show_gst_split,
    bill_footer: state.bill_footer,
    business_day_start: state.business_day_start,
  };
}

interface RestaurantPageFormProps {
  restaurant: Pick<
    RestaurantRow,
    "id" | "name" | "slug" | "logo_url" | "phone" | "address"
  >;
  profile: RestaurantProfileRow;
  initialGallery: RestaurantGalleryRow[];
}

export function RestaurantPageForm({
  restaurant,
  profile,
  initialGallery,
}: RestaurantPageFormProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const initial = useMemo(
    () => buildInitialState(restaurant, profile),
    [restaurant, profile]
  );

  const [savedSnapshot, setSavedSnapshot] = useState<string>(
    JSON.stringify(initial)
  );
  const [form, setForm] = useState<EditorFormState>(initial);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isDirty = JSON.stringify(form) !== savedSnapshot;

  // Warn before closing/leaving tab when there are unsaved changes.
  useEffect(() => {
    if (!isDirty) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  function clearFieldError(key: string) {
    setFormError(null);
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function updateField<K extends keyof EditorFormState>(
    key: K,
    value: EditorFormState[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
    clearFieldError(key);
  }

  function updateDay(day: WeekdayKey, patch: Partial<DayTimingFormRow>) {
    setForm((prev) => ({
      ...prev,
      timings: {
        ...prev.timings,
        [day]: {
          ...prev.timings[day],
          ...patch,
        },
      },
    }));
    clearFieldError("timings");
  }

  function copyFirstDayToAll() {
    const first = form.timings.mon;
    setForm((prev) => ({
      ...prev,
      timings: {
        mon: { ...first },
        tue: { ...first },
        wed: { ...first },
        thu: { ...first },
        fri: { ...first },
        sat: { ...first },
        sun: { ...first },
      },
    }));
    clearFieldError("timings");
    showToast("Copied Monday timings to all days", "success");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const payload = stateToPayload(form);
    const parsed = restaurantPageSchema.safeParse(payload);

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
        parsed.error.issues[0]?.message ?? "Please fix the highlighted fields.";
      setFormError(firstMessage);
      showToast(firstMessage, "error");
      return;
    }

    setSaving(true);
    try {
      const result = await saveRestaurantPage(payload);

      if (!result.ok) {
        if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors);
        }
        setFormError(result.error);
        showToast(result.error, "error");
        return;
      }

      const nextState = buildInitialState(
        { phone: result.phone, address: result.address },
        result.profile
      );
      setForm(nextState);
      setSavedSnapshot(JSON.stringify(nextState));
      showToast("Saved", "success");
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

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      {/* Header */}
      <header className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Link
            href="/admin/settings"
            className="inline-flex w-fit items-center gap-1 text-label-md font-semibold text-primary-text hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Settings</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-headline-lg font-bold text-on-surface">
              Restaurant Page
            </h1>
            {isDirty ? (
              <span className="rounded-full bg-warning-container px-2.5 py-0.5 text-label-sm font-semibold text-on-warning-container">
                Unsaved changes
              </span>
            ) : null}
          </div>
          <p className="text-body-sm text-on-surface-variant lg:text-body-md">
            Edit what appears on your public website, menu, and printed bills.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-md border border-outline-admin bg-surface-card px-4 text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            <span>View page</span>
          </a>

          <button
            type="submit"
            form="restaurant-page-form"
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
        </div>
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
        id="restaurant-page-form"
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col gap-4 lg:gap-6"
      >
        <BasicsCard
          slug={restaurant.slug}
          tagline={form.tagline}
          about={form.about}
          features={form.features}
          disabled={saving}
          errors={fieldErrors}
          onTaglineChange={(v) => updateField("tagline", v)}
          onAboutChange={(v) => updateField("about", v)}
          onFeaturesChange={(v) => updateField("features", v)}
        />

        <ContactCard
          phone={form.phone}
          address={form.address}
          whatsapp={form.whatsapp}
          mapUrl={form.map_url}
          instagramUrl={form.instagram_url}
          facebookUrl={form.facebook_url}
          disabled={saving}
          errors={fieldErrors}
          onChange={(field, value) => updateField(field, value)}
        />

        <TimingsCard
          hasTimings={form.hasTimings}
          timings={form.timings}
          disabled={saving}
          error={fieldErrors.timings}
          onEnableTimings={() => {
            setForm((prev) => ({ ...prev, hasTimings: true }));
            clearFieldError("timings");
          }}
          onClearTimings={() => {
            setForm((prev) => ({ ...prev, hasTimings: false }));
            clearFieldError("timings");
          }}
          onUpdateDay={updateDay}
          onCopyFirstDayToAll={copyFirstDayToAll}
        />

        <PublicMenuCard
          landingEnabled={form.landing_enabled}
          publicMenuEnabled={form.public_menu_enabled}
          publicMenuShowPrices={form.public_menu_show_prices}
          publicMenuHideUnavailable={form.public_menu_hide_unavailable}
          disabled={saving}
          onChange={(field, value) => updateField(field, value)}
        />

        <BillDetailsCard
          billPrefix={form.bill_prefix}
          gstin={form.gstin}
          fssai={form.fssai}
          taxLabel={form.tax_label}
          showGstSplit={form.show_gst_split}
          billFooter={form.bill_footer}
          disabled={saving}
          errors={fieldErrors}
          onChange={(field, value) => {
            if (field === "tax_label") {
              updateField("tax_label", value as TaxLabel);
            } else if (field === "show_gst_split") {
              updateField("show_gst_split", Boolean(value));
            } else {
              updateField(field, String(value));
            }
          }}
        />

        <BusinessDayCard
          businessDayStart={form.business_day_start}
          disabled={saving}
          error={fieldErrors.business_day_start}
          onChange={(v) => updateField("business_day_start", v)}
        />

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

      {/* Gallery saves immediately, kept outside #restaurant-page-form */}
      <GalleryCard
        restaurantId={restaurant.id}
        initialGallery={initialGallery}
      />
    </div>
  );
}
