import {
  getOfficeLocalDateTime,
  officeDayRange,
  formatOfficeDate,
} from "@/lib/time";
import type { MyBookingDto } from "./bookings.types";

export type MyBookingGroup = {
  label: string;
  date: string;
  bookings: MyBookingDto[];
};

export function groupMyBookingsByOffice(
  bookings: MyBookingDto[],
  now: Date,
  timezone: string,
): MyBookingGroup[] {
  const today = getOfficeLocalDateTime(now, timezone).date;

  const todayRange = officeDayRange(now, timezone);
  const tomorrow = getOfficeLocalDateTime(todayRange.end, timezone).date;

  const groups = new Map<string, MyBookingDto[]>();

  for (const booking of bookings) {
    const date = getOfficeLocalDateTime(
      new Date(booking.startsAt),
      timezone,
    ).date;

    const group = groups.get(date) ?? [];
    group.push(booking);
    groups.set(date, group);
  }

  return Array.from(groups, ([date, items]) => ({
    date,
    label:
      date === today
        ? "Today"
        : date === tomorrow
          ? "Tomorrow"
          : formatOfficeDate(new Date(items[0]!.startsAt), timezone),
    bookings: items,
  }));
}
