import { describe, expect, it } from "vitest";
import {
  canBook,
  isValidBookingTime,
  openManualIntervals,
  openWindows,
  overlaps,
  nextBookableSlot,
  roomStatusAt,
  isWithinOfficeHours
} from "./bookings.rules";

type RoomInput = Parameters<typeof roomStatusAt>[0];
type BookingInput = Parameters<typeof roomStatusAt>[1][number] &
  Parameters<typeof canBook>[0]["existing"][number];

const at = new Date("2026-12-08T10:00:00");

const room = (overrides: Partial<RoomInput> = {}): RoomInput => ({
  id: "r1",
  bookingType: "WHOLE_ROOM",
  seats: [],
  ...overrides,
});

const booking = (overrides: Partial<BookingInput> = {}): BookingInput => ({
  id: "b1",
  title: null,
  roomId: "r1",
  seatId: null,
  holderId: "user-2",
  startsAt: new Date("2026-12-08T09:00:00"),
  endsAt: new Date("2026-12-08T11:00:00"),
  status: "CONFIRMED",
  holderName: "Ahmed",
  holderPhotoUrl: null,
  createdById: "user-1",
  createdAt: new Date("2026-12-08T08:00:00"),
  updatedAt: new Date("2026-12-08T08:00:00"),
  cancelledAt: null,
  ...overrides,
});

type CanBookInput = Parameters<typeof canBook>[0];

const officeDateOn = (day: string, time: string) =>
  new Date(`${day}T${time}:00+02:00`);
const officeDate = (time: string) => officeDateOn("2026-12-08", time);

const validRoom: CanBookInput["room"] = {
  id: "r1",
  code: "ROOM-1",
  name: "Meeting Room",
  capacity: 4,
  bookingType: "WHOLE_ROOM",
  floorNumber: 1,
  isActive: true,
  equipment: [],
  seats: [],
};

const validUser: CanBookInput["user"] = {
  id: "user-1",
  name: "Employee",
  email: "employee@example.com",
  role: "EMPLOYEE",
};

const validRequest: CanBookInput["request"] = {
  roomId: "r1",
  holderId: "user-1",
  startsAt: officeDate("14:15"),
  endsAt: officeDate("15:00"),
};

const validCanBookInput: CanBookInput = {
  request: validRequest,
  room: validRoom,
  existing: [],
  user: validUser,
  now: officeDate("14:07"),
  tz: "Africa/Cairo",
};

describe("overlaps", () => {
  const range = (start: string, end: string) => ({
    startsAt: new Date(`2026-12-08T${start}:00Z`),
    endsAt: new Date(`2026-12-08T${end}:00Z`),
  });

  it("returns true when ranges overlap", () => {
    expect(overlaps(range("09:00", "10:00"), range("09:30", "10:30"))).toBe(
      true,
    );
  });

  it("returns false when ranges touch at the end", () => {
    expect(overlaps(range("09:00", "10:00"), range("10:00", "11:00"))).toBe(
      false,
    );
  });

  it("returns false when ranges do not overlap", () => {
    expect(overlaps(range("09:00", "10:00"), range("11:00", "12:00"))).toBe(
      false,
    );
  });
});

describe("nextBookableSlot", () => {
  const tz = "Africa/Cairo";

  it("rounds 14:07 up to 14:15", () => {
    const now = new Date("2026-12-08T12:07:00Z");

    expect(nextBookableSlot(now, tz).toISOString()).toBe(
      "2026-12-08T12:15:00.000Z",
    );
  });

  it("keeps an exact quarter-hour when seconds are zero", () => {
    const now = new Date("2026-12-08T12:15:00Z");

    expect(nextBookableSlot(now, tz).toISOString()).toBe(
      "2026-12-08T12:15:00.000Z",
    );
  });

  it("moves to the next quarter-hour when seconds are present", () => {
    const now = new Date("2026-12-08T12:15:01Z");

    expect(nextBookableSlot(now, tz).toISOString()).toBe(
      "2026-12-08T12:30:00.000Z",
    );
  });
});

describe("openWindows", () => {
  const tz = "Africa/Cairo";
  const day = "2026-12-08";
  const futureDay = "2026-12-09";
  const openWindowsFor = (
    options: {
      bookings?: BookingInput[];
      day?: string;
      now?: Date;
    } = {},
  ) =>
    openWindows({
      bookings: options.bookings ?? [],
      day: options.day ?? day,
      now: options.now ?? officeDate("07:00"),
      tz,
      length: 30,
    });

  it("returns all 24 windows for an empty future day", () => {
    const windows = openWindowsFor({ day: futureDay });

    expect(windows).toHaveLength(24);
    expect(windows[0]).toEqual({
      startsAt: officeDateOn(futureDay, "08:00"),
      endsAt: officeDateOn(futureDay, "08:30"),
    });
    expect(windows.at(-1)).toEqual({
      startsAt: officeDateOn(futureDay, "19:30"),
      endsAt: officeDateOn(futureDay, "20:00"),
    });
  });

  it("removes confirmed bookings from the available windows", () => {
    const windows = openWindowsFor({
      bookings: [
        booking({
          startsAt: officeDate("09:00"),
          endsAt: officeDate("10:00"),
        }),
        booking({
          id: "cancelled",
          startsAt: officeDate("10:00"),
          endsAt: officeDate("11:00"),
          status: "CANCELLED",
        }),
      ],
    });

    expect(windows).toHaveLength(22);
    const startsAt = windows.map((window) => window.startsAt.toISOString());
    expect(startsAt).not.toContain(officeDate("09:00").toISOString());
    expect(startsAt).not.toContain(officeDate("09:30").toISOString());
    expect(startsAt).toContain(officeDate("10:00").toISOString());
  });

  it("starts today at the first 30-minute candidate after the next bookable slot", () => {
    const windows = openWindowsFor({ day, now: officeDate("14:07") });

    expect(windows[0]?.startsAt).toEqual(officeDate("14:30"));
  });

  it("keeps a candidate when the next bookable boundary is exactly 14:30", () => {
    const windows = openWindowsFor({ day, now: officeDate("14:30") });

    expect(windows[0]?.startsAt).toEqual(officeDate("14:30"));
  });

  it("returns no windows when today's next bookable boundary is 20:00", () => {
    expect(openWindowsFor({ day, now: officeDate("19:46") })).toEqual([]);
  });

  it("starts a future day at 08:00 regardless of today's time", () => {
    const windows = openWindowsFor({
      day: futureDay,
      now: officeDate("19:46"),
    });

    expect(windows[0]?.startsAt).toEqual(officeDateOn(futureDay, "08:00"));
  });

  it("allows a window when a confirmed booking ends at its start", () => {
    const windows = openWindowsFor({
      bookings: [
        booking({ startsAt: officeDate("08:00"), endsAt: officeDate("08:30") }),
      ],
    });

    expect(windows[0]?.startsAt).toEqual(officeDate("08:30"));
  });

  it("blocks every window overlapped by any part of a confirmed booking", () => {
    const windows = openWindowsFor({
      bookings: [
        booking({ startsAt: officeDate("08:15"), endsAt: officeDate("08:45") }),
      ],
    });

    const startsAt = windows.map((window) => window.startsAt.toISOString());
    expect(startsAt).not.toContain(officeDate("08:00").toISOString());
    expect(startsAt).not.toContain(officeDate("08:30").toISOString());
    expect(windows[0]?.startsAt).toEqual(officeDate("09:00"));
  });

  it("never returns a window ending after 20:00", () => {
    const windows = openWindowsFor({ day: futureDay });

    expect(windows.at(-1)).toEqual({
      startsAt: officeDateOn(futureDay, "19:30"),
      endsAt: officeDateOn(futureDay, "20:00"),
    });
    expect(
      windows.every(
        (window) => window.endsAt <= officeDateOn(futureDay, "20:00"),
      ),
    ).toBe(true);
  });
});

describe("openManualIntervals", () => {
  const tz = "Africa/Cairo";
  const day = "2026-12-08";
  const futureDay = "2026-12-09";
  const intervalsFor = (
    options: {
      bookings?: BookingInput[];
      day?: string;
      now?: Date;
    } = {},
  ) =>
    openManualIntervals({
      bookings: options.bookings ?? [],
      day: options.day ?? day,
      now: options.now ?? officeDate("07:00"),
      tz,
    });

  it("returns all 48 quarter-hour intervals for an empty future day", () => {
    const intervals = intervalsFor({ day: futureDay });

    expect(intervals).toHaveLength(48);
    expect(intervals[0]).toEqual({
      startsAt: officeDateOn(futureDay, "08:00"),
      endsAt: officeDateOn(futureDay, "08:15"),
    });
    expect(intervals.at(-1)).toEqual({
      startsAt: officeDateOn(futureDay, "19:45"),
      endsAt: officeDateOn(futureDay, "20:00"),
    });
  });

  it("keeps 08:00–08:15 free when a confirmed booking starts at 08:20", () => {
    const intervals = intervalsFor({
      day: futureDay,
      bookings: [
        booking({
          startsAt: officeDateOn(futureDay, "08:20"),
          endsAt: officeDateOn(futureDay, "09:00"),
        }),
      ],
    });

    expect(intervals).toContainEqual({
      startsAt: officeDateOn(futureDay, "08:00"),
      endsAt: officeDateOn(futureDay, "08:15"),
    });
    expect(intervals).not.toContainEqual({
      startsAt: officeDateOn(futureDay, "08:15"),
      endsAt: officeDateOn(futureDay, "08:30"),
    });
  });

  it("allows an interval starting exactly at the booking end", () => {
    const intervals = intervalsFor({
      day: futureDay,
      bookings: [
        booking({
          startsAt: officeDateOn(futureDay, "08:00"),
          endsAt: officeDateOn(futureDay, "08:15"),
        }),
      ],
    });

    expect(intervals).toContainEqual({
      startsAt: officeDateOn(futureDay, "08:15"),
      endsAt: officeDateOn(futureDay, "08:30"),
    });
  });

  it("excludes cancelled bookings from manual availability", () => {
    const intervals = intervalsFor({
      day: futureDay,
      bookings: [
        booking({
          status: "CANCELLED",
          startsAt: officeDateOn(futureDay, "08:00"),
          endsAt: officeDateOn(futureDay, "08:30"),
        }),
      ],
    });

    expect(intervals.slice(0, 2)).toEqual([
      {
        startsAt: officeDateOn(futureDay, "08:00"),
        endsAt: officeDateOn(futureDay, "08:15"),
      },
      {
        startsAt: officeDateOn(futureDay, "08:15"),
        endsAt: officeDateOn(futureDay, "08:30"),
      },
    ]);
  });

  it("rounds today's first eligible interval up to the office quarter-hour", () => {
    const intervals = intervalsFor({ now: officeDate("14:07") });

    expect(intervals[0]?.startsAt).toEqual(officeDate("14:15"));
  });
});

describe("isValidBookingTime", () => {
  const tz = "Africa/Cairo";

  it("accepts a booking between 08:00 and 20:00 on 15-minute slots", () => {
    expect(
      isValidBookingTime(officeDate("14:15"), officeDate("15:00"), tz),
    ).toBe(true);
  });

  it("rejects a booking starting before 08:00", () => {
    expect(
      isValidBookingTime(officeDate("07:45"), officeDate("08:30"), tz),
    ).toBe(false);
  });

  it("rejects a booking ending after 20:00", () => {
    expect(
      isValidBookingTime(officeDate("19:30"), officeDate("20:15"), tz),
    ).toBe(false);
  });

  it("rejects a booking crossing midnight", () => {
    expect(
      isValidBookingTime(
        officeDate("23:30"),
        new Date("2026-12-08T22:15:00Z"),
        tz,
      ),
    ).toBe(false);
  });

  it("rejects times outside the 15-minute grid", () => {
    expect(
      isValidBookingTime(officeDate("14:10"), officeDate("15:00"), tz),
    ).toBe(false);
  });

  it("rejects times containing seconds", () => {
    const start = new Date("2026-12-08T12:15:30Z");

    expect(isValidBookingTime(start, officeDate("15:00"), tz)).toBe(false);
  });
});

describe("canBook", () => {
  it("allows a valid booking", () => {
    expect(canBook(validCanBookInput)).toEqual({ ok: true });
  });
  it("rejects a booking when the end time is before the start time", () => {
    const result = canBook({
      ...validCanBookInput,
      request: {
        ...validRequest,
        startsAt: officeDate("15:00"),
        endsAt: officeDate("14:15"),
      },
    });

    expect(result).toEqual({
      ok: false,
      reason: "The end time must be after the start time.",
    });
  });
  it("rejects a booking that ends after 20:00", () => {
    const result = canBook({
      ...validCanBookInput,
      request: {
        ...validRequest,
        startsAt: officeDate("19:45"),
        endsAt: officeDate("20:15"),
      },
    });

    expect(result).toEqual({
      ok: false,
      reason: "Bookings must be between 08:00 and 20:00.",
    });
  });
  it("rejects a booking that starts before the next bookable slot", () => {
    const result = canBook({
      ...validCanBookInput,
      request: {
        ...validRequest,
        startsAt: officeDate("14:00"),
        endsAt: officeDate("14:30"),
      },
    });

    expect(result).toEqual({
      ok: false,
      reason: "Pick a start time from 14:15 onward.",
    });
  });
  it("rejects booking an inactive room", () => {
    const result = canBook({
      ...validCanBookInput,
      room: {
        ...validRoom,
        isActive: false,
      },
    });

    expect(result).toEqual({
      ok: false,
      reason: "This room isn't available for booking.",
    });
  });
  it("rejects a seat-level booking without a seat", () => {
    const result = canBook({
      ...validCanBookInput,
      room: {
        ...validRoom,
        bookingType: "SEAT_LEVEL",
        seats: [
          {
            id: "seat-1",
            roomId: "r1",
            number: 1,
            isActive: true,
            equipment: [],
          },
        ],
      },
    });

    expect(result).toEqual({
      ok: false,
      reason: "Pick a seat in the Silent Room.",
    });
  });

  it("rejects a seat selection for a whole-room booking", () => {
    const result = canBook({
      ...validCanBookInput,
      request: {
        ...validRequest,
        seatId: "seat-1",
      },
    });

    expect(result).toEqual({
      ok: false,
      reason: "Pick a seat in the Silent Room.",
    });
  });

  it("allows a whole-room booking when seatId is null", () => {
    const result = canBook({
      ...validCanBookInput,
      request: {
        ...validRequest,
        seatId: null,
      },
    });

    expect(result).toEqual({ ok: true });
  });

  it("allows an admin to book on behalf of another user", () => {
    const result = canBook({
      ...validCanBookInput,
      request: {
        ...validRequest,
        holderId: "user-2",
      },
      user: {
        ...validUser,
        role: "ADMIN",
      },
    });
    expect(result).toEqual({ ok: true });
  });
  it("rejects an employee booking on behalf of another user", () => {
    const result = canBook({
      ...validCanBookInput,
      request: {
        ...validRequest,
        holderId: "user-2",
      },
    });

    expect(result).toEqual({
      ok: false,
      reason: "You can only book for yourself.",
    });
  });
  it("rejects a booking that overlaps an existing confirmed booking", () => {
    const result = canBook({
      ...validCanBookInput,
      existing: [
        booking({
          startsAt: officeDate("14:30"),
          endsAt: officeDate("15:30"),
        }),
      ],
    });

    expect(result).toEqual({
      ok: false,
      reason: "This room is already booked from 14:30 – 15:30.",
    });
  });
  it("allows a booking that overlaps an existing cancelled booking", () => {
    const result = canBook({
      ...validCanBookInput,
      existing: [
        booking({
          startsAt: officeDate("14:30"),
          endsAt: officeDate("15:30"),
          status: "CANCELLED",
        }),
      ],
    });

    expect(result).toEqual({ ok: true });
  });
  it("rejects an overlapping booking for the same seat", () => {
    const result = canBook({
      ...validCanBookInput,
      room: {
        ...validRoom,
        bookingType: "SEAT_LEVEL",
        seats: [
          {
            id: "seat-1",
            roomId: "r1",
            number: 1,
            isActive: true,
            equipment: [],
          },
        ],
      },
      request: {
        ...validRequest,
        seatId: "seat-1",
      },
      existing: [
        booking({
          seatId: "seat-1",
          startsAt: officeDate("14:30"),
          endsAt: officeDate("15:30"),
        }),
      ],
    });

    expect(result).toEqual({
      ok: false,
      reason: "This room is already booked from 14:30 – 15:30.",
    });
  });
  it("rejects a seat booking when the whole room is already booked", () => {
    const result = canBook({
      ...validCanBookInput,
      room: {
        ...validRoom,
        bookingType: "SEAT_LEVEL",
        seats: [
          {
            id: "seat-1",
            roomId: "r1",
            number: 1,
            isActive: true,
            equipment: [],
          },
        ],
      },
      request: {
        ...validRequest,
        seatId: "seat-1",
      },
      existing: [
        booking({
          seatId: null,
          startsAt: officeDate("14:30"),
          endsAt: officeDate("15:30"),
        }),
      ],
    });

    expect(result).toEqual({
      ok: false,
      reason: "This room is already booked from 14:30 – 15:30.",
    });
  });
});

describe("roomStatusAt", () => {
  it("returns AVAILABLE when the room has no bookings", () => {
    expect(roomStatusAt(room(), [], at, "user-1")).toMatchObject({
      status: "AVAILABLE",
      freeUntil: null,
      currentBookings: [],
    });
  });

  it("returns the next booking start as freeUntil", () => {
    const nextBooking = booking({
      startsAt: new Date("2026-12-08T14:30:00"),
      endsAt: new Date("2026-12-08T15:00:00"),
    });

    expect(roomStatusAt(room(), [nextBooking], at, "user-1").freeUntil).toEqual(
      nextBooking.startsAt,
    );
  });

  it("returns BOOKED when another user holds the room", () => {
    expect(roomStatusAt(room(), [booking()], at, "user-1").status).toBe(
      "BOOKED",
    );
  });

  it("returns YOURS when the current user holds the room", () => {
    expect(
      roomStatusAt(room(), [booking({ holderId: "user-1" })], at, "user-1")
        .status,
    ).toBe("YOURS");
  });

  it("uses holderId when an admin booked on behalf of the current user", () => {
    const adminCreatedBooking = booking({
      holderId: "user-1",
    });

    expect(
      roomStatusAt(room(), [adminCreatedBooking], at, "user-1").status,
    ).toBe("YOURS");
  });

  it("returns AVAILABLE when a booking ends exactly at the requested time", () => {
    const endedBooking = booking({
      endsAt: at,
    });

    expect(roomStatusAt(room(), [endedBooking], at, "user-1").status).toBe(
      "AVAILABLE",
    );
  });

  it("ignores cancelled bookings", () => {
    const cancelledBooking = booking({
      status: "CANCELLED",
    });

    expect(roomStatusAt(room(), [cancelledBooking], at, "user-1").status).toBe(
      "AVAILABLE",
    );
  });

  it("counts only active seats in a seat-level room", () => {
    const silentRoom = room({
      bookingType: "SEAT_LEVEL",
      seats: [
        { id: "s1", number: 1, isActive: true },
        { id: "s2", number: 2, isActive: true },
        { id: "s3", number: 3, isActive: false },
      ],
    });

    const result = roomStatusAt(silentRoom, [], at, "user-1");

    expect(result.seats).toEqual({
      available: 2,
      total: 2,
    });
    expect(result.seatAvailability).toEqual([
      { id: "s1", number: 1, state: "free" },
      { id: "s2", number: 2, state: "free" },
    ]);
    expect(result.seats?.available).toBe(
      result.seatAvailability?.filter((seat) => seat.state === "free").length,
    );
    expect(result.seats?.total).toBe(result.seatAvailability?.length);
    expect(result.status).toBe("AVAILABLE");
  });

  it("returns YOURS when the current user holds a seat", () => {
    const silentRoom = room({
      bookingType: "SEAT_LEVEL",
      seats: [
        { id: "s1", number: 1, isActive: true },
        { id: "s2", number: 2, isActive: true },
      ],
    });

    const result = roomStatusAt(
      silentRoom,
      [booking({ seatId: "s1", holderId: "user-1" })],
      at,
      "user-1",
    );

    expect(result.status).toBe("YOURS");
    expect(result.seats).toEqual({
      available: 1,
      total: 2,
    });
    expect(result.seatAvailability).toEqual([
      {
        id: "s1",
        number: 1,
        state: "yours",
        holder: { name: "Ahmed", photoUrl: null },
      },
      { id: "s2", number: 2, state: "free" },
    ]);
  });

  it("maps other users' active seat bookings to taken and excludes inactive seats", () => {
    const silentRoom = room({
      bookingType: "SEAT_LEVEL",
      seats: [
        { id: "s1", number: 1, isActive: true },
        { id: "s2", number: 2, isActive: true },
        { id: "s3", number: 3, isActive: false },
      ],
    });

    const result = roomStatusAt(
      silentRoom,
      [
        booking({
          seatId: "s2",
          holderName: "Rawda",
          holderPhotoUrl: "/rawda.png",
        }),
        booking({
          id: "inactive-booking",
          seatId: "s3",
          holderName: "Ignored",
        }),
      ],
      at,
      "user-1",
    );

    expect(result.seatAvailability).toEqual([
      { id: "s1", number: 1, state: "free" },
      {
        id: "s2",
        number: 2,
        state: "taken",
        holder: { name: "Rawda", photoUrl: "/rawda.png" },
      },
    ]);
    expect(result.seats).toEqual({ available: 1, total: 2 });
    expect(result.seats?.available).toBe(
      result.seatAvailability?.filter((seat) => seat.state === "free").length,
    );
    expect(result.seats?.total).toBe(result.seatAvailability?.length);
  });

  it("returns BOOKED when all active seats are occupied", () => {
    const silentRoom = room({
      bookingType: "SEAT_LEVEL",
      seats: [
        { id: "s1", number: 1, isActive: true },
        { id: "s2", number: 2, isActive: true },
      ],
    });

    const result = roomStatusAt(
      silentRoom,
      [
        booking({ id: "b1", seatId: "s1", holderId: "user-2" }),
        booking({ id: "b2", seatId: "s2", holderId: "user-3" }),
      ],
      at,
      "user-1",
    );

    expect(result.status).toBe("BOOKED");
    expect(result.seats).toEqual({
      available: 0,
      total: 2,
    });
    expect(result.currentBookings).toHaveLength(2);
  });
});
describe("isWithinOfficeHours", () => {
  const tz = "Africa/Cairo";

  it("accepts 08:00", () => {
    expect(isWithinOfficeHours(new Date("2026-12-14T06:00:00.000Z"), tz)).toBe(
      true,
    );
  });

  it("accepts 08:15", () => {
    expect(isWithinOfficeHours(new Date("2026-12-14T06:15:00.000Z"), tz)).toBe(
      true,
    );
  });

  it("accepts 20:00", () => {
    expect(isWithinOfficeHours(new Date("2026-12-14T18:00:00.000Z"), tz)).toBe(
      true,
    );
  });

  it("rejects times before office hours", () => {
    expect(isWithinOfficeHours(new Date("2026-12-14T05:45:00.000Z"), tz)).toBe(
      false,
    );
  });

  it("rejects times after office hours", () => {
    expect(isWithinOfficeHours(new Date("2026-12-14T18:15:00.000Z"), tz)).toBe(
      false,
    );
  });

  it("rejects times outside the 15-minute grid", () => {
    expect(isWithinOfficeHours(new Date("2026-12-14T06:10:00.000Z"), tz)).toBe(
      false,
    );
  });

  it("rejects seconds", () => {
    expect(isWithinOfficeHours(new Date("2026-12-14T06:00:30.000Z"), tz)).toBe(
      false,
    );
  });

  it("rejects invalid dates", () => {
    expect(isWithinOfficeHours(new Date("invalid"), tz)).toBe(false);
  });
});
