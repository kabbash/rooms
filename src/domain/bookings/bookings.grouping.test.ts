import { describe, it, expect } from "vitest";
import { groupMyBookingsByOffice } from "./bookings.grouping";
import type { MyBookingDto } from "./bookings.types";

const createBooking = (id: string, startsAt: string): MyBookingDto => ({
  id,
  title: null,
  startsAt,
  endsAt: new Date(new Date(startsAt).getTime() + 60 * 60 * 1000).toISOString(),
  room: {
    name: "Meeting Room",
    code: "MR-01",
    bookingType: "WHOLE_ROOM",
    floor: {
      number: 2,
      name: "Floor 2",
    },
  },
  seat: null,
});

describe("groupMyBookingsByOffice", () => {
  const timezone = "Africa/Cairo";
  const now = new Date("2026-12-23T08:00:00.000Z"); // 10:00 Cairo

  it("groups bookings by office-local date", () => {
    const bookings = [
      createBooking("1", "2026-12-23T09:00:00.000Z"),
      createBooking("2", "2026-12-23T12:00:00.000Z"),
      createBooking("3", "2026-12-24T08:00:00.000Z"),
    ];

    const groups = groupMyBookingsByOffice(bookings, now, timezone);

    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({
      label: "Today",
      date: "2026-12-23",
      bookings: [{ id: "1" }, { id: "2" }],
    });
    expect(groups[1]).toMatchObject({
      label: "Tomorrow",
      date: "2026-12-24",
      bookings: [{ id: "3" }],
    });
  });

  it("uses the formatted date for bookings after tomorrow", () => {
    const bookings = [createBooking("1", "2026-12-25T09:00:00.000Z")];

    const groups = groupMyBookingsByOffice(bookings, now, timezone);

    expect(groups[0]?.label).toBe("Friday, 25 Dec");
    expect(groups[0]?.date).toBe("2026-12-25");
  });

  it("keeps bookings in the same group in their original order", () => {
    const bookings = [
      createBooking("1", "2026-12-23T12:00:00.000Z"),
      createBooking("2", "2026-12-23T09:00:00.000Z"),
    ];

    const groups = groupMyBookingsByOffice(bookings, now, timezone);

    expect(groups[0]?.bookings.map((booking) => booking.id)).toEqual([
      "1",
      "2",
    ]);
  });

  it("handles office dates across daylight saving time changes", () => {
    const dstNow = new Date("2026-04-23T20:30:00.000Z");
    const bookings = [createBooking("1", "2026-04-24T08:00:00.000Z")];

    const groups = groupMyBookingsByOffice(bookings, dstNow, timezone);

    expect(groups[0]?.label).toBe("Tomorrow");
    expect(groups[0]?.date).toBe("2026-04-24");
  });

  it("returns an empty array when there are no bookings", () => {
    expect(groupMyBookingsByOffice([], now, timezone)).toEqual([]);
  });
});
