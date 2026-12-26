"use client";

import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { TaxLabel } from "@/types/database";

interface BillDetailsCardProps {
  billPrefix: string;
  gstin: string;
  fssai: string;
  taxLabel: TaxLabel;
  showGstSplit: boolean;
  billFooter: string;
  disabled?: boolean;
  errors: Record<string, string>;
  onChange: (
    field:
      | "bill_prefix"
      | "gstin"
      | "fssai"
      | "tax_label"
      | "show_gst_split"
      | "bill_footer",
    value: string | boolean
  ) => void;
}

export function BillDetailsCard({
  billPrefix,
  gstin,
  fssai,
  taxLabel,
  showGstSplit,
  billFooter,
  disabled = false,
  errors,
  onChange,
}: BillDetailsCardProps) {
  const examplePrefix = billPrefix.trim().toUpperCase() || "SD";

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
      <h2 className="text-headline-md font-bold text-on-surface">
        Bill Details
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-label-md font-semibold text-on-surface">
            Bill Prefix
          </span>
          <Input
            type="text"
            maxLength={6}
            value={billPrefix}
            onChange={(e) =>
              onChange("bill_prefix", e.target.value.toUpperCase())
            }
            disabled={disabled}
            placeholder="SD"
            className="font-mono uppercase"
            aria-invalid={Boolean(errors.bill_prefix)}
          />
          {errors.bill_prefix ? (
            <span className="text-body-sm font-medium text-error">
              {errors.bill_prefix}
            </span>
          ) : (
            <span className="text-body-sm text-on-surface-variant">
              Used for new bill numbers like{" "}
              <span className="font-mono font-semibold text-on-surface">
                {examplePrefix}-000123
              </span>
              . Changing it affects only new bills.
            </span>
          )}
        </label>

        <fieldset className="flex flex-col gap-1">
          <legend className="text-label-md font-semibold text-on-surface">
            Tax Label
          </legend>
          <div className="grid grid-cols-2 gap-2">
            {(["Tax", "GST"] as const).map((option) => {
              const active = taxLabel === option;
              return (
                <button
                  key={option}
                  type="button"
                  disabled={disabled}
                  onClick={() => onChange("tax_label", option)}
                  aria-pressed={active}
                  className={
                    active
                      ? "min-h-[48px] cursor-pointer rounded-md border-2 border-primary bg-primary-container text-label-md font-semibold text-on-primary-container"
                      : "min-h-[48px] cursor-pointer rounded-md border border-outline-admin bg-surface-card text-label-md font-semibold text-on-surface hover:bg-surface-container disabled:opacity-50"
                  }
                >
                  {option}
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-label-md font-semibold text-on-surface">
            GSTIN{" "}
            <span className="font-normal text-on-surface-variant">
              (optional)
            </span>
          </span>
          <Input
            type="text"
            maxLength={15}
            value={gstin}
            onChange={(e) => onChange("gstin", e.target.value.toUpperCase())}
            disabled={disabled}
            placeholder="22AAAAA0000A1Z5"
            className="font-mono uppercase"
            aria-invalid={Boolean(errors.gstin)}
          />
          {errors.gstin ? (
            <span className="text-body-sm font-medium text-error">
              {errors.gstin}
            </span>
          ) : (
            <span className="text-body-sm text-on-surface-variant">
              Enter only if your restaurant is GST registered. Ask your
              accountant how your bill should look.
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-label-md font-semibold text-on-surface">
            FSSAI Number{" "}
            <span className="font-normal text-on-surface-variant">
              (optional)
            </span>
          </span>
          <Input
            type="text"
            inputMode="numeric"
            maxLength={14}
            value={fssai}
            onChange={(e) => onChange("fssai", e.target.value)}
            disabled={disabled}
            placeholder="14-digit licence number"
            className="tabular-nums"
            aria-invalid={Boolean(errors.fssai)}
          />
          {errors.fssai ? (
            <span className="text-body-sm font-medium text-error">
              {errors.fssai}
            </span>
          ) : (
            <span className="text-body-sm text-on-surface-variant">
              Exactly 14 digits.
            </span>
          )}
        </label>
      </div>

      <div className="flex min-h-[48px] items-center justify-between gap-4">
        <div>
          <label
            htmlFor="toggle-gst-split"
            className="cursor-pointer text-body-md font-medium text-on-surface"
          >
            Show CGST and SGST split
          </label>
          <p className="text-body-sm text-on-surface-variant">
            Splits the tax into two equal halves on the bill. Ask your
            accountant before using this.
          </p>
        </div>
        <Switch
          id="toggle-gst-split"
          checked={showGstSplit}
          onCheckedChange={(checked) => onChange("show_gst_split", checked)}
          disabled={disabled}
        />
      </div>

      <label className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="text-label-md font-semibold text-on-surface">
            Bill Footer Message{" "}
            <span className="font-normal text-on-surface-variant">
              (optional)
            </span>
          </span>
          <span className="text-label-sm tabular-nums text-on-surface-variant">
            {billFooter.length}/120
          </span>
        </div>
        <Input
          type="text"
          maxLength={120}
          value={billFooter}
          onChange={(e) => onChange("bill_footer", e.target.value)}
          disabled={disabled}
          placeholder="e.g. Thank you! Visit us again."
          aria-invalid={Boolean(errors.bill_footer)}
        />
        {errors.bill_footer ? (
          <span className="text-body-sm font-medium text-error">
            {errors.bill_footer}
          </span>
        ) : null}
      </label>
    </section>
  );
}
