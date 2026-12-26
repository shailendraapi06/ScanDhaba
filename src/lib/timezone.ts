import type { DayTiming, RestaurantTimings, WeekdayKey } from "@/types/database";

export const IST_TIMEZONE = "Asia/Kolkata";

export const WEEKDAY_ORDER: readonly WeekdayKey[] = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
] as const;

export const WEEKDAY_LABELS: Record<WeekdayKey, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

export const WEEKDAY_SHORT_LABELS: Record<WeekdayKey, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};

const WEEKDAY_MAP: Record<string, WeekdayKey> = {
  mon: "mon",
  tue: "tue",
  wed: "wed",
  thu: "thu",
  fri: "fri",
  sat: "sat",
  sun: "sun",
};

const weekdayFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: IST_TIMEZONE,
  weekday: "short",
});

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: IST_TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export interface IstNow {
  weekday: WeekdayKey;
  /** 24-hour HH:MM in Asia/Kolkata (e.g. "09:05", "23:30") */
  time: string;
  /** Minutes since 00:00 IST (0..1439) */
  minutes: number;
}

/**
 * Returns the current weekday key (mon..sun) and HH:MM in Asia/Kolkata.
 */
export function getCurrentIstTime(date: Date = new Date()): IstNow {
  const weekdayPart = weekdayFormatter.format(date).toLowerCase().slice(0, 3);
  const weekday = WEEKDAY_MAP[weekdayPart] ?? "mon";

  const rawTime = timeFormatter.format(date);
  const [rawH = "00", rawM = "00"] = rawTime.split(":");
  // Some ICU implementations format midnight as "24:00".
  const hour = Number(rawH) === 24 ? 0 : Number(rawH);
  const minute = Number(rawM);

  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");

  return {
    weekday,
    time: `${hh}:${mm}`,
    minutes: hour * 60 + minute,
  };
}

/**
 * Parses a 24-hour "HH:MM" string into minutes since midnight (0..1439), or null if invalid.
 */
export function parseTimeToMinutes(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Formats a 24-hour "HH:MM" string as 12-hour clock text (e.g. "23:00" -> "11:00 PM").
 */
export function formatTime12h(value: string): string {
  const mins = parseTimeToMinutes(value);
  if (mins === null) return value;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function isOpenTiming(
  timing: DayTiming | undefined
): timing is { open: string; close: string } {
  return (
    Boolean(timing) &&
    typeof timing === "object" &&
    "open" in timing! &&
    "close" in timing! &&
    typeof timing.open === "string" &&
    typeof timing.close === "string"
  );
}

export function hasAnyTimings(timings: RestaurantTimings): boolean {
  return WEEKDAY_ORDER.some((day) => {
    const entry = timings[day];
    if (!entry) return false;
    if ("closed" in entry && entry.closed) return true;
    return isOpenTiming(entry);
  });
}

export interface OpenNowStatus {
  isOpen: boolean;
  label: string;
}

/**
 * Computes the current Open now / Closed status in Asia/Kolkata from weekly timings.
 * Supports closing after midnight (where close < open spills into the next morning).
 */
export function getOpenNowStatus(
  timings: RestaurantTimings,
  now: IstNow = getCurrentIstTime()
): OpenNowStatus | null {
  if (!hasAnyTimings(timings)) return null;

  const todayIdx = WEEKDAY_ORDER.indexOf(now.weekday);
  const prevDayKey = WEEKDAY_ORDER[(todayIdx + 6) % 7];
  const prevTiming = timings[prevDayKey];

  // 1. Check if yesterday's schedule spills past midnight into the current minute.
  if (isOpenTiming(prevTiming)) {
    const prevOpen = parseTimeToMinutes(prevTiming.open);
    const prevClose = parseTimeToMinutes(prevTiming.close);
    if (
      prevOpen !== null &&
      prevClose !== null &&
      prevClose < prevOpen &&
      now.minutes < prevClose
    ) {
      return {
        isOpen: true,
        label: `Open now · closes ${formatTime12h(prevTiming.close)}`,
      };
    }
  }

  // 2. Check today's schedule.
  const todayTiming = timings[now.weekday];
  if (isOpenTiming(todayTiming)) {
    const openMin = parseTimeToMinutes(todayTiming.open);
    const closeMin = parseTimeToMinutes(todayTiming.close);
    if (openMin !== null && closeMin !== null) {
      if (closeMin > openMin) {
        if (now.minutes >= openMin && now.minutes < closeMin) {
          return {
            isOpen: true,
            label: `Open now · closes ${formatTime12h(todayTiming.close)}`,
          };
        }
        if (now.minutes < openMin) {
          return {
            isOpen: false,
            label: `Closed · opens today at ${formatTime12h(todayTiming.open)}`,
          };
        }
      } else if (closeMin < openMin) {
        // Overnight shift starting today and closing tomorrow morning.
        if (now.minutes >= openMin) {
          return {
            isOpen: true,
            label: `Open now · closes ${formatTime12h(todayTiming.close)}`,
          };
        }
        return {
          isOpen: false,
          label: `Closed · opens today at ${formatTime12h(todayTiming.open)}`,
        };
      }
    }
  }

  // 3. Closed for the rest of today — look ahead up to 7 days for the next opening.
  for (let offset = 1; offset <= 7; offset += 1) {
    const dayKey = WEEKDAY_ORDER[(todayIdx + offset) % 7];
    const entry = timings[dayKey];
    if (isOpenTiming(entry) && parseTimeToMinutes(entry.open) !== null) {
      return {
        isOpen: false,
        label: `Closed · opens ${WEEKDAY_SHORT_LABELS[dayKey]} ${formatTime12h(entry.open)}`,
      };
    }
  }

  return {
    isOpen: false,
    label: "Closed today",
  };
}

const billDateTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST_TIMEZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/**
 * Formats an ISO timestamp in Asia/Kolkata for receipts (e.g. "26 Dec 2026, 8:45 PM").
 */
export function formatBillDateTimeIst(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const parts = billDateTimeFormatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  const day = get("day");
  const month = get("month");
  const year = get("year");
  const hour = get("hour");
  const minute = get("minute");
  const dayPeriod = get("dayPeriod").toUpperCase();
  if (!day || !month || !year || !hour || !minute || !dayPeriod) {
    return billDateTimeFormatter.format(date);
  }
  return `${day} ${month} ${year}, ${hour}:${minute} ${dayPeriod}`;
}

const istDatePartsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: IST_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Validates a strict calendar date string in YYYY-MM-DD format (e.g. rejects "2026-02-30").
 */
export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [yStr, mStr, dStr] = value.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Adds (or subtracts) whole calendar days to a YYYY-MM-DD string.
 */
export function addDays(dateString: string, n: number): string {
  if (!isValidDateString(dateString)) return dateString;
  const [y, m, d] = dateString.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + Math.trunc(n)));
  const yy = String(dt.getUTCFullYear()).padStart(4, "0");
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/**
 * Returns the first day (YYYY-MM-01) of the month containing dateString.
 */
export function startOfMonth(dateString: string): string {
  if (!isValidDateString(dateString)) return dateString;
  return `${dateString.slice(0, 7)}-01`;
}

/**
 * Returns the current business date (YYYY-MM-DD) in Asia/Kolkata.
 * If the current IST clock time is strictly before businessDayStart ("HH:MM" or "HH:MM:SS"),
 * the business date is the previous calendar day.
 */
export function getBusinessDate(
  now: Date = new Date(),
  businessDayStart: string = "00:00"
): string {
  const parts = istDatePartsFormatter.formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  const todayIst = `${year}-${month}-${day}`;

  const bdsShort = businessDayStart.trim().slice(0, 5);
  const bdsMinutes = parseTimeToMinutes(bdsShort) ?? 0;
  const { minutes: currentMinutes } = getCurrentIstTime(now);

  if (bdsMinutes > 0 && currentMinutes < bdsMinutes) {
    return addDays(todayIst, -1);
  }
  return todayIst;
}

/**
 * Formats an ISO timestamp or Date as "YYYY-MM-DD" in Asia/Kolkata (or "" if null/invalid).
 */
export function formatIstDate(
  ts: string | Date | null | undefined
): string {
  if (!ts) return "";
  const date = ts instanceof Date ? ts : new Date(ts);
  if (Number.isNaN(date.getTime())) return "";
  const parts = istDatePartsFormatter.formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  if (!year || !month || !day) return "";
  return `${year}-${month}-${day}`;
}

/**
 * Formats an ISO timestamp or Date as "YYYY-MM-DD HH:mm" in Asia/Kolkata (or "" if null/invalid).
 */
export function formatIstDateTime(
  ts: string | Date | null | undefined
): string {
  if (!ts) return "";
  const date = ts instanceof Date ? ts : new Date(ts);
  if (Number.isNaN(date.getTime())) return "";
  const datePart = formatIstDate(date);
  if (!datePart) return "";
  const rawTime = timeFormatter.format(date);
  const [rawH = "00", rawM = "00"] = rawTime.split(":");
  // Some ICU implementations format midnight as "24:00".
  const hour = Number(rawH) === 24 ? 0 : Number(rawH);
  const minute = Number(rawM);
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return `${datePart} ${hh}:${mm}`;
}
