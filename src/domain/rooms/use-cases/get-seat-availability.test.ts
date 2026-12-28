import { describe, expect, it, vi, beforeEach } from "vitest";
import type { Seat } from "@/domain/rooms/rooms.types";

vi.mock("@/repositories/rooms/queries/find-active-seats-by-room", () => ({
  findActiveSeatsByRoom: vi.fn(),
}));

vi.mock(
  "@/repositories/bookings/queries/find-seat-bookings-overlapping",
  () => ({
    findSeatBookingsOverlapping: vi.fn(),
  }),
);

vi.mock("@/repositories/auth/session", () => ({
  getSessionUser: vi.fn(),
}));

import { findActiveSeatsByRoom } from "@/repositories/rooms/queries/find-active-seats-by-room";
import { findSeatBookingsOverlapping } from "@/repositories/bookings/queries/find-seat-bookings-overlapping";
import { getSessionUser } from "@/repositories/auth/session";
import { getSeatAvailability } from "./get-seat-availability";

const seats: Seat[] = [
  {
    id: "s1",
    roomId: "r1",
    number: 1,
    isActive: true,
    equipment: [{ name: "Monitor", iconKey: "monitor" }],
  },
  {
    id: "s2",
    roomId: "r1",
    number: 2,
    isActive: true,
    equipment: [],
  },
];

const startsAt = new Date("2026-12-08T10:00:00.000Z");
const endsAt = new Date("2026-12-08T11:00:00.000Z");

describe("getSeatAvailability", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(findActiveSeatsByRoom).mockResolvedValue(seats);
    vi.mocked(findSeatBookingsOverlapping).mockResolvedValue([]);
    vi.mocked(getSessionUser).mockResolvedValue(null);
  });

  it("returns active seats as FREE when there are no overlapping bookings", async () => {
    const result = await getSeatAvailability("r1", startsAt, endsAt);

    expect(result).toEqual([
      {
        id: "s1",
        number: 1,
        equipment: [{ name: "Monitor", iconKey: "monitor" }],
        status: "FREE",
      },
      {
        id: "s2",
        number: 2,
        equipment: [],
        status: "FREE",
      },
    ]);
  });

  it("returns HELD with holder and booking details when another user booked the seat", async () => {
    vi.mocked(findSeatBookingsOverlapping).mockResolvedValue([
      {
        seatId: "s1",
        holderId: "user-other",
        startsAt: new Date("2026-12-08T10:30:00.000Z"),
        endsAt: new Date("2026-12-08T12:00:00.000Z"),
        holder: { name: "Rawda", photoUrl: "/rawda.png" },
      },
    ]);

    const result = await getSeatAvailability("r1", startsAt, endsAt);

    expect(result[0]).toEqual({
      id: "s1",
      number: 1,
      equipment: [{ name: "Monitor", iconKey: "monitor" }],
      status: "HELD",
      booking: {
        holderName: "Rawda",
        holderPhotoUrl: "/rawda.png",
        startsAt: new Date("2026-12-08T10:30:00.000Z"),
        endsAt: new Date("2026-12-08T12:00:00.000Z"),
      },
    });
  });

  it("returns YOURS when the current user holds the booking", async () => {
    vi.mocked(getSessionUser).mockResolvedValue({
      id: "user-current",
      name: "Alex",
      email: "alex@example.com",
      role: "EMPLOYEE",
    });

    vi.mocked(findSeatBookingsOverlapping).mockResolvedValue([
      {
        seatId: "s2",
        holderId: "user-current",
        startsAt,
        endsAt,
        holder: { name: "Alex", photoUrl: null },
      },
    ]);

    const result = await getSeatAvailability("r1", startsAt, endsAt);

    expect(result[1]).toMatchObject({
      id: "s2",
      status: "YOURS",
      booking: {
        holderName: "Alex",
        holderPhotoUrl: null,
      },
    });
  });

  it("keeps the earliest overlapping booking for each seat", async () => {
    vi.mocked(findSeatBookingsOverlapping).mockResolvedValue([
      {
        seatId: "s1",
        holderId: "user-first",
        startsAt: new Date("2026-12-08T10:00:00.000Z"),
        endsAt: new Date("2026-12-08T10:30:00.000Z"),
        holder: { name: "First", photoUrl: null },
      },
      {
        seatId: "s1",
        holderId: "user-second",
        startsAt: new Date("2026-12-08T10:30:00.000Z"),
        endsAt: new Date("2026-12-08T11:00:00.000Z"),
        holder: { name: "Second", photoUrl: null },
      },
    ]);

    const result = await getSeatAvailability("r1", startsAt, endsAt);

    expect(result[0]).toMatchObject({
      status: "HELD",
      booking: { holderName: "First" },
    });
  });

  it("loads seats, bookings, and current user for the requested room and window", async () => {
    await getSeatAvailability("r1", startsAt, endsAt);

    expect(findActiveSeatsByRoom).toHaveBeenCalledWith("r1");
    expect(findSeatBookingsOverlapping).toHaveBeenCalledWith(
      "r1",
      startsAt,
      endsAt,
    );
    expect(getSessionUser).toHaveBeenCalledOnce();
  });
});
