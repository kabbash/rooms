import { TZDate } from "@date-fns/tz";
import { format, addDays, startOfDay } from "date-fns";

export const OFFICE_HOURS = {
  start: "08:00",
  end: "20:00",
  stepMinutes: 15,
} as const;

export function toOfficeTime(date: Date, tz: string): TZDate {
  return new TZDate(date.getTime(), tz);
}

/** Office-local date/time strings for comparisons and date/time picker defaults. */
export function getOfficeLocalDateTime(
  date: Date,
  tz: string,
): { date: string; time: string } {
  const officeDate = toOfficeTime(date, tz);
  const year = officeDate.getFullYear();
  const month = String(officeDate.getMonth() + 1).padStart(2, "0");
  const day = String(officeDate.getDate()).padStart(2, "0");

  return {
    date: `${year}-${month}-${day}`,
    time: formatOfficeTime(date, tz),
  };
}

/** True when an office-local date and time have already passed. */
export function isOfficeDateTimeInPast(
  day: string,
  time: string,
  now: Date,
  tz: string,
): boolean {
  const current = getOfficeLocalDateTime(now, tz);
  if (day < current.date) return true;
  if (day > current.date) return false;

  try {
    return fromOfficeLocal(day, time, tz).getTime() < now.getTime();
  } catch {
    return true;
  }
}

/** All 96 quarter-hour options in a day, formatted as HH:mm. */
export function getQuarterHourTimes(): string[] {
  return Array.from({ length: 96 }, (_, index) => {
    const minutes = index * 15;
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  });
}

/**
 * Today's choices begin at the next quarter-hour boundary. Future dates keep
 * the full day; past dates have no valid choices.
 */
export function getAvailableBookingTimes(
  day: string,
  now: Date,
  tz: string,
): string[] {
  const officeNow = toOfficeTime(now, tz);
  const officeDate = getOfficeLocalDateTime(now, tz).date;

  if (day < officeDate) return [];
  if (day > officeDate) return getQuarterHourTimes();

  const minutes = officeNow.getHours() * 60 + officeNow.getMinutes();
  const hasSubMinuteTime =
    officeNow.getSeconds() > 0 || officeNow.getMilliseconds() > 0;
  const firstAvailableMinute =
    Math.ceil((minutes + Number(hasSubMinuteTime)) / 15) * 15;

  return getQuarterHourTimes().filter((time) => {
    const [hour, minute] = time.split(":").map(Number);
    return hour! * 60 + minute! >= firstAvailableMinute;
  });
}

/** Date/time validation shared by the modal and deterministic unit tests. */
export function getBookingDateTimeError(
  day: string,
  from: string,
  to: string,
  now: Date,
  tz: string,
): string | null {
  if (!day || !from || !to) return "Choose a date, start time, and end time.";

  try {
    if (isOfficeDateTimeInPast(day, from, now, tz)) {
      return "The selected start time has already passed. Choose a current or future time.";
    }
    if (isOfficeDateTimeInPast(day, to, now, tz)) {
      return "The selected end time has already passed. Choose a current or future time.";
    }
    if (fromOfficeLocal(day, to, tz) <= fromOfficeLocal(day, from, tz)) {
      return "The end time must be later than the start time.";
    }
  } catch {
    return "Choose a valid date and time.";
  }

  return null;
}

export function fromOfficeLocal(day: string, time: string, tz: string): Date {
  const [year, month, dayOfMonth] = day.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);

  if (
    ![year, month, dayOfMonth, hours, minutes].every(Number.isInteger) ||
    month! < 1 ||
    month! > 12 ||
    dayOfMonth! < 1 ||
    dayOfMonth! > new Date(Date.UTC(year!, month!, 0)).getUTCDate() ||
    hours! < 0 ||
    hours! > 23 ||
    minutes! < 0 ||
    minutes! > 59
  ) {
    throw new Error("Invalid office date or time");
  }

  const officeDate = new TZDate(
    year!,
    month! - 1,
    dayOfMonth!,
    hours!,
    minutes!,
    tz,
  );

  return new Date(officeDate.getTime());
}

export function officeDayRange(
  date: Date,
  tz: string,
): { start: Date; end: Date } {
  const officeDate = toOfficeTime(date, tz);
  const start = startOfDay(officeDate);
  const end = startOfDay(addDays(officeDate, 1));

  return {
    start: new Date(start.getTime()),
    end: new Date(end.getTime()),
  };
}

export function formatOfficeTime(date: Date, tz: string): string {
  return format(toOfficeTime(date, tz), "HH:mm");
}

export function formatOfficeDate(date: Date, tz: string): string {
  return format(toOfficeTime(date, tz), "EEEE, dd MMM");
}

export function formatOfficeRange(start: Date, end: Date, tz: string): string {
  return `${formatOfficeTime(start, tz)} – ${formatOfficeTime(end, tz)}`;
}

/** Formats an elapsed duration as compact hours and minutes. */
export function formatDuration(start: Date, end: Date): string {
  const startMs = start.getTime();
  const endMs = end.getTime();

  if (
    !Number.isFinite(startMs) ||
    !Number.isFinite(endMs) ||
    endMs <= startMs
  ) {
    throw new RangeError("End time must be after start time.");
  }

  const totalMinutes = Math.floor((endMs - startMs) / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return (
    [hours > 0 ? `${hours}h` : "", minutes > 0 ? `${minutes}m` : ""]
      .filter(Boolean)
      .join(" ") || "1m"
  );
}
