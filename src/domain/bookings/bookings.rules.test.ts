import { describe, expect, it } from "vitest";
import { roomStatusAt, isWithinOfficeHours } from "./bookings.rules";

type RoomInput = Parameters<typeof roomStatusAt>[0];
type BookingInput = Parameters<typeof roomStatusAt>[1][number];

const at = new Date("2026-12-08T10:00:00");

const room = (overrides: Partial<RoomInput> = {}): RoomInput => ({
  id: "r1",
  bookingType: "WHOLE_ROOM",
  seats: [],
  ...overrides,
});

const booking = (overrides: Partial<BookingInput> = {}): BookingInput => ({
  id: "b1",
  roomId: "r1",
  seatId: null,
  holderId: "user-2",
  startsAt: new Date("2026-12-08T09:00:00"),
  endsAt: new Date("2026-12-08T11:00:00"),
  status: "CONFIRMED",
  holderName: "Ahmed",
  holderPhotoUrl: null,
  ...overrides,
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
