"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SelectDate } from "@/components/ui/select-date";
import { SelectOptions } from "@/components/ui/select-options";
import {
  fromOfficeLocal,
  getOfficeLocalDateTime,
  formatOfficeDate,
  formatOfficeTime,
} from "@/lib/time";
import {
  getOfficeTimeSlots,
  isWithinOfficeHours,
} from "@/domain/bookings/bookings.rules";

type TimeControlProps = {
  initialAt: string | null;
  timezone: string;
};

const NOW_VALUE = "now";

export function TimeControl({ initialAt, timezone }: TimeControlProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const now = new Date();
  const initialDateTime = initialAt
    ? getOfficeLocalDateTime(new Date(initialAt), timezone)
    : getOfficeLocalDateTime(now, timezone);

  const [date, setDate] = useState(initialDateTime.date);
  const [time, setTime] = useState(initialDateTime.time);
  const [isNow, setIsNow] = useState(!initialAt);

  function updateUrl(value: Date | null) {
    const params = new URLSearchParams(searchParams.toString());

    if (!value) {
      params.delete("at");
    } else {
      const selected = getOfficeLocalDateTime(value, timezone);
      params.set("at", `${selected.date}T${selected.time}`);
    }

    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }

  function selectTime(selectedTime: string) {
    if (selectedTime === NOW_VALUE) {
      backToNow();
      return;
    }

    try {
      const selectedAt = fromOfficeLocal(date, selectedTime, timezone);

      if (
        selectedAt <= new Date() ||
        !isWithinOfficeHours(selectedAt, timezone)
      ) {
        return;
      }

      setTime(selectedTime);
      setIsNow(false);
      updateUrl(selectedAt);
    } catch {}
  }

  function selectDate(selectedDate: string) {
    if (!selectedDate) return;

    const now = new Date();
    const today = getOfficeLocalDateTime(now, timezone).date;

    if (selectedDate < today) return;

    const availableTimes = getOfficeTimeSlots().filter((value) => {
      if (selectedDate > today) return true;

      try {
        return fromOfficeLocal(selectedDate, value, timezone) > now;
      } catch {
        return false;
      }
    });

    if (availableTimes.length === 0) return;

    selectTimeForDate(selectedDate, availableTimes[0]!);
  }

  function selectTimeForDate(selectedDate: string, selectedTime: string) {
    try {
      const selectedAt = fromOfficeLocal(selectedDate, selectedTime, timezone);

      if (
        selectedAt <= new Date() ||
        !isWithinOfficeHours(selectedAt, timezone)
      ) {
        return;
      }

      setDate(selectedDate);
      setTime(selectedTime);
      setIsNow(false);
      updateUrl(selectedAt);
    } catch {
      // Invalid date/time: ignore the selection.
    }
  }

  function backToNow() {
    setIsNow(true);
    const current = getOfficeLocalDateTime(new Date(), timezone);
    setDate(current.date);
    setTime(current.time);
    updateUrl(null);
  }

  const current = getOfficeLocalDateTime(new Date(), timezone);
  const todayDate = current.date;

  const timeOptions = [
    { label: `Now (${current.time})`, value: NOW_VALUE },
    ...getOfficeTimeSlots().map((slot) => ({
      label: slot,
      value: slot,
      disabled:
        date === todayDate &&
        fromOfficeLocal(date, slot, timezone) <= new Date(),
    })),
  ];
  const selectedAt = isNow ? null : fromOfficeLocal(date, time, timezone);
  const announcement = selectedAt
    ? `Showing availability on ${formatOfficeDate(selectedAt, timezone)} at ${formatOfficeTime(selectedAt, timezone)}`
    : "Showing availability now";
  return (
    <section className="mt-6 space-y-4 rounded-lg border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-label-md font-medium">Check availability</h2>

        {!isNow && (
          <button
            type="button"
            onClick={backToNow}
            className="cursor-pointer text-label-sm text-brand underline"
          >
            Back to Now
          </button>
        )}
      </div>

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectDate
          label="Date"
          value={date}
          minValue={todayDate}
          onChange={selectDate}
        />

        <SelectOptions
          label="Time"
          options={timeOptions}
          value={isNow ? NOW_VALUE : time}
          onChange={selectTime}
        />
      </div>
    </section>
  );
}
