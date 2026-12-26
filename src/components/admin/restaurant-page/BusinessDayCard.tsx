"use client";

interface BusinessDayCardProps {
  businessDayStart: string;
  disabled?: boolean;
  error?: string;
  onChange: (value: string) => void;
}

export function BusinessDayCard({
  businessDayStart,
  disabled = false,
  error,
  onChange,
}: BusinessDayCardProps) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
      <h2 className="text-headline-md font-bold text-on-surface">
        Business Day
      </h2>

      <label className="flex flex-col gap-1.5">
        <span className="text-label-md font-semibold text-on-surface">
          Business day start time (IST)
        </span>
        <input
          type="time"
          value={businessDayStart}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          className="min-h-[48px] w-full max-w-[180px] rounded-md border border-outline-admin bg-surface-card px-4 text-body-md tabular-nums text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
        />
        {error ? (
          <span className="text-body-sm font-medium text-error">{error}</span>
        ) : (
          <p className="text-body-sm text-on-surface-variant">
            A bill belongs to the business day in which its table was opened.
            Use a time such as 04:00 if you stay open past midnight. Changing
            this changes which day older bills appear under in History and
            exports.
          </p>
        )}
      </label>
    </section>
  );
}
