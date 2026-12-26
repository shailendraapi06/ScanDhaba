"use client";

import { Input } from "@/components/ui/input";

interface ContactCardProps {
  phone: string;
  address: string;
  whatsapp: string;
  mapUrl: string;
  instagramUrl: string;
  facebookUrl: string;
  disabled?: boolean;
  errors: Record<string, string>;
  onChange: (
    field:
      | "phone"
      | "address"
      | "whatsapp"
      | "map_url"
      | "instagram_url"
      | "facebook_url",
    value: string
  ) => void;
}

export function ContactCard({
  phone,
  address,
  whatsapp,
  mapUrl,
  instagramUrl,
  facebookUrl,
  disabled = false,
  errors,
  onChange,
}: ContactCardProps) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
      <div>
        <h2 className="text-headline-md font-bold text-on-surface">Contact</h2>
        <p className="text-body-sm text-on-surface-variant">
          Phone and address are shared with Settings (one source of truth).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
            value={phone}
            onChange={(e) => onChange("phone", e.target.value)}
            disabled={disabled}
            placeholder="+91 98765 43210"
            className="tabular-nums"
            aria-invalid={Boolean(errors.phone)}
          />
          {errors.phone ? (
            <span className="text-body-sm font-medium text-error">
              {errors.phone}
            </span>
          ) : null}
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-label-md font-semibold text-on-surface">
            WhatsApp Number{" "}
            <span className="font-normal text-on-surface-variant">
              (optional)
            </span>
          </span>
          <Input
            type="tel"
            maxLength={24}
            value={whatsapp}
            onChange={(e) => onChange("whatsapp", e.target.value)}
            disabled={disabled}
            placeholder="919876543210"
            className="tabular-nums"
            aria-invalid={Boolean(errors.whatsapp)}
          />
          {errors.whatsapp ? (
            <span className="text-body-sm font-medium text-error">
              {errors.whatsapp}
            </span>
          ) : (
            <span className="text-body-sm text-on-surface-variant">
              Country code first, for example 919876543210.
            </span>
          )}
        </label>
      </div>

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
          value={address}
          onChange={(e) => onChange("address", e.target.value)}
          disabled={disabled}
          placeholder="Shop no, street, area, city"
          aria-invalid={Boolean(errors.address)}
        />
        {errors.address ? (
          <span className="text-body-sm font-medium text-error">
            {errors.address}
          </span>
        ) : null}
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-label-md font-semibold text-on-surface">
          Google Maps Link{" "}
          <span className="font-normal text-on-surface-variant">
            (optional)
          </span>
        </span>
        <Input
          type="url"
          maxLength={500}
          value={mapUrl}
          onChange={(e) => onChange("map_url", e.target.value)}
          disabled={disabled}
          placeholder="https://maps.app.goo.gl/..."
          aria-invalid={Boolean(errors.map_url)}
        />
        {errors.map_url ? (
          <span className="text-body-sm font-medium text-error">
            {errors.map_url}
          </span>
        ) : (
          <span className="text-body-sm text-on-surface-variant">
            Must start with https://
          </span>
        )}
      </label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-label-md font-semibold text-on-surface">
            Instagram Link{" "}
            <span className="font-normal text-on-surface-variant">
              (optional)
            </span>
          </span>
          <Input
            type="url"
            maxLength={300}
            value={instagramUrl}
            onChange={(e) => onChange("instagram_url", e.target.value)}
            disabled={disabled}
            placeholder="https://instagram.com/yourhandle"
            aria-invalid={Boolean(errors.instagram_url)}
          />
          {errors.instagram_url ? (
            <span className="text-body-sm font-medium text-error">
              {errors.instagram_url}
            </span>
          ) : null}
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-label-md font-semibold text-on-surface">
            Facebook Link{" "}
            <span className="font-normal text-on-surface-variant">
              (optional)
            </span>
          </span>
          <Input
            type="url"
            maxLength={300}
            value={facebookUrl}
            onChange={(e) => onChange("facebook_url", e.target.value)}
            disabled={disabled}
            placeholder="https://facebook.com/yourpage"
            aria-invalid={Boolean(errors.facebook_url)}
          />
          {errors.facebook_url ? (
            <span className="text-body-sm font-medium text-error">
              {errors.facebook_url}
            </span>
          ) : null}
        </label>
      </div>
    </section>
  );
}
