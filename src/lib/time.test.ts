import { describe, it, expect } from "vitest";
import {
  toOfficeTime,
  fromOfficeLocal,
  officeDayRange,
  formatOfficeTime,
  formatOfficeDate,
  formatOfficeRange,
  formatDuration,
  getOfficeLocalDateTime,
  isOfficeDateTimeInPast,
  getAvailableBookingTimes,
  getBookingDateTimeError,
  getQuarterHourTimes,
} from "./time";

describe("office-local booking date and time", () => {
  const now = new Date("2026-12-09T12:00:00.000Z"); // 14:00 in Cairo

  it("gets the office date without using the computer's timezone", () => {
    expect(getOfficeLocalDateTime(now, "Africa/Cairo")).toEqual({
      date: "2026-12-09",
      time: "14:00",
    });
  });

  it("rejects yesterday but allows today", () => {
    expect(
      isOfficeDateTimeInPast("2026-12-08", "23:30", now, "Africa/Cairo"),
    ).toBe(true);
    expect(
      isOfficeDateTimeInPast("2026-12-09", "14:00", now, "Africa/Cairo"),
    ).toBe(false);
  });

  it("rejects a past time today and allows a future time today", () => {
    expect(
      isOfficeDateTimeInPast("2026-12-09", "13:30", now, "Africa/Cairo"),
    ).toBe(true);
    expect(
      isOfficeDateTimeInPast("2026-12-09", "14:30", now, "Africa/Cairo"),
    ).toBe(false);
  });

  it("keeps future dates selectable regardless of their time", () => {
    expect(
      isOfficeDateTimeInPast("2026-12-10", "08:00", now, "Africa/Cairo"),
    ).toBe(false);
  });

  it("generates 96 options across the full day at 15-minute intervals", () => {
    const times = getQuarterHourTimes();

    expect(times).toHaveLength(96);
    expect(times[0]).toBe("00:00");
    expect(times.at(-1)).toBe("23:45");
    expect(
      times.every((time, index) => {
        if (index === 0) return true;
        const [hour, minute] = time.split(":").map(Number);
        const [previousHour, previousMinute] =
          times[index - 1]!.split(":").map(Number);
        return (
          hour! * 60 + minute! - (previousHour! * 60 + previousMinute!) === 15
        );
      }),
    ).toBe(true);
  });

  it("rounds today's first option up to the next quarter-hour", () => {
    const times = getAvailableBookingTimes("2026-12-09", now, "Africa/Cairo");
    const betweenBoundaries = new Date("2026-12-09T12:07:00.000Z"); // 14:07 Cairo
    const afterBoundary = new Date("2026-12-09T12:15:01.000Z"); // 14:15:01 Cairo

    expect(times[0]).toBe("14:00");
    expect(
      getAvailableBookingTimes(
        "2026-12-09",
        betweenBoundaries,
        "Africa/Cairo",
      )[0],
    ).toBe("14:15");
    expect(
      getAvailableBookingTimes("2026-12-09", afterBoundary, "Africa/Cairo")[0],
    ).toBe("14:30");
  });

  it("does not include elapsed options today and keeps all options for future dates", () => {
    const today = getAvailableBookingTimes("2026-12-09", now, "Africa/Cairo");
    const tomorrow = getAvailableBookingTimes(
      "2026-12-10",
      now,
      "Africa/Cairo",
    );

    expect(today).not.toContain("13:45");
    expect(today[0]).toBe("14:00");
    expect(tomorrow).toEqual(getQuarterHourTimes());
  });

  it("requires an end time after the start time", () => {
    expect(
      getBookingDateTimeError(
        "2026-12-10",
        "10:30",
        "10:30",
        now,
        "Africa/Cairo",
      ),
    ).toBe("The end time must be later than the start time.");
    expect(
      getBookingDateTimeError(
        "2026-12-10",
        "10:30",
        "10:45",
        now,
        "Africa/Cairo",
      ),
    ).toBeNull();
  });

  it("revalidates and blocks a start time that passes while the modal is open", () => {
    const beforeSlot = new Date("2026-12-09T12:00:00.000Z"); // 14:00 Cairo
    const afterSlot = new Date("2026-12-09T12:16:00.000Z"); // 14:16 Cairo

    expect(
      getBookingDateTimeError(
        "2026-12-09",
        "14:15",
        "14:30",
        beforeSlot,
        "Africa/Cairo",
      ),
    ).toBeNull();
    expect(
      getBookingDateTimeError(
        "2026-12-09",
        "14:15",
        "14:30",
        afterSlot,
        "Africa/Cairo",
      ),
    ).toMatch(/start time has already passed/i);
  });
});

describe("toOfficeTime", () => {
  it("converts a UTC date to Cairo office time", () => {
    const date = new Date("2026-11-23T12:30:00.000Z");

    const result = toOfficeTime(date, "Africa/Cairo");

    expect(result.getHours()).toBe(14);
    expect(result.getMinutes()).toBe(30);
  });
});

describe("fromOfficeLocal", () => {
  it("converts Cairo local date and time to UTC", () => {
    const result = fromOfficeLocal("2026-11-23", "14:30", "Africa/Cairo");

    expect(result.toISOString()).toBe("2026-11-23T12:30:00.000Z");
  });

  it("supports a timezone other than Cairo", () => {
    const result = fromOfficeLocal("2026-01-15", "09:00", "America/New_York");

    expect(result.toISOString()).toBe("2026-01-15T14:00:00.000Z");
  });

  it("throws an error for invalid date or time", () => {
    expect(() =>
      fromOfficeLocal("2026-02-30", "14:30", "Africa/Cairo"),
    ).toThrow("Invalid office date or time");

    expect(() =>
      fromOfficeLocal("2026-11-23", "25:00", "Africa/Cairo"),
    ).toThrow("Invalid office date or time");
  });
});

describe("officeDayRange", () => {
  it("returns the start and end of a Cairo office day in UTC", () => {
    const date = new Date("2026-11-23T12:00:00.000Z");

    const result = officeDayRange(date, "Africa/Cairo");

    expect(result.start.toISOString()).toBe("2026-11-22T22:00:00.000Z");
    expect(result.end.toISOString()).toBe("2026-11-23T22:00:00.000Z");
  });

  it("handles a day that crosses midnight in Cairo", () => {
    const date = new Date("2026-11-23T22:30:00.000Z");

    const result = officeDayRange(date, "Africa/Cairo");

    expect(result.start.toISOString()).toBe("2026-11-23T22:00:00.000Z");
    expect(result.end.toISOString()).toBe("2026-11-24T22:00:00.000Z");
  });

  it("handles the Cairo daylight saving time start", () => {
    const date = new Date("2026-04-24T12:00:00.000Z");

    const result = officeDayRange(date, "Africa/Cairo");

    const duration = result.end.getTime() - result.start.getTime();

    expect(duration).toBe(23 * 60 * 60 * 1000);
  });

  it("handles the Cairo daylight saving time end", () => {
    const date = new Date("2026-10-29T12:00:00.000Z");

    const result = officeDayRange(date, "Africa/Cairo");

    const duration = result.end.getTime() - result.start.getTime();

    expect(duration).toBe(25 * 60 * 60 * 1000);
  });
});

describe("formatOfficeTime", () => {
  it("formats time using the 24-hour format", () => {
    const date = new Date("2026-11-23T12:30:00.000Z");

    expect(formatOfficeTime(date, "Africa/Cairo")).toBe("14:30");
  });
});

describe("formatOfficeDate", () => {
  it("formats the date using the expected format", () => {
    const date = new Date("2026-11-23T12:30:00.000Z");

    expect(formatOfficeDate(date, "Africa/Cairo")).toBe("Monday, 23 Nov");
  });
});

describe("formatOfficeRange", () => {
  it("formats a time range using the 24-hour format", () => {
    const start = new Date("2026-11-23T12:30:00.000Z");
    const end = new Date("2026-11-23T13:30:00.000Z");

    expect(formatOfficeRange(start, end, "Africa/Cairo")).toBe("14:30 – 15:30");
  });
});

describe("formatDuration", () => {
  const start = new Date("2026-12-10T10:00:00.000Z");

  it("formats durations under an hour", () => {
    expect(formatDuration(start, new Date(start.getTime() + 45 * 60_000))).toBe(
      "45m",
    );
  });

  it("formats exactly one hour without zero minutes", () => {
    expect(formatDuration(start, new Date(start.getTime() + 60 * 60_000))).toBe(
      "1h",
    );
  });

  it("formats hours and remaining minutes", () => {
    expect(formatDuration(start, new Date(start.getTime() + 90 * 60_000))).toBe(
      "1h 30m",
    );
  });

  it("rounds a positive sub-minute duration up to one minute", () => {
    expect(formatDuration(start, new Date(start.getTime() + 1))).toBe("1m");
  });

  it("does not round a fractional minute up", () => {
    expect(
      formatDuration(start, new Date(start.getTime() + 60 * 60_000 + 1)),
    ).toBe("1h");
  });

  it.each([
    { label: "zero", elapsedMs: 0 },
    { label: "negative", elapsedMs: -60_000 },
  ])("rejects a $label duration", ({ elapsedMs }) => {
    expect(() =>
      formatDuration(start, new Date(start.getTime() + elapsedMs)),
    ).toThrow(RangeError);
  });

  it("rejects invalid dates", () => {
    expect(() => formatDuration(new Date(Number.NaN), start)).toThrow(
      RangeError,
    );
  });
});
