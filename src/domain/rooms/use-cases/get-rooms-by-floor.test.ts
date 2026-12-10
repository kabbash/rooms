import { describe, expect, it, vi } from "vitest";
import type { Room } from "@/domain/rooms/rooms.types";

vi.mock("@/repositories/rooms/queries/find-active-rooms", () => ({
  findActiveRooms: vi.fn(),
}));

vi.mock("@/repositories/bookings/queries/find-bookings-in-range", () => ({
  findBookingsInRange: vi.fn(),
}));

vi.mock("@/repositories/auth/session", () => ({
  getSessionUser: vi.fn(),
}));

vi.mock("@/lib/env", () => ({
  env: { OFFICE_TIMEZONE: "Africa/Cairo" },
}));

import { findActiveRooms } from "@/repositories/rooms/queries/find-active-rooms";
import { findBookingsInRange } from "@/repositories/bookings/queries/find-bookings-in-range";
import { getSessionUser } from "@/repositories/auth/session";
import { getRoomsByFloor } from "./get-rooms-by-floor";

const cairo: Room = {
  id: "r1",
  code: "Maadi Office-2-1",
  name: "Cairo",
  capacity: 9,
  bookingType: "WHOLE_ROOM",
  floorNumber: 2,
  isActive: true,
  equipment: [],
  seats: [],
};

describe("getRoomsByFloor", () => {
  it("returns floors of room-card DTOs with availability", async () => {
    vi.mocked(findActiveRooms).mockResolvedValue([cairo]);
    vi.mocked(findBookingsInRange).mockResolvedValue([]);
    vi.mocked(getSessionUser).mockResolvedValue(null);

    const at = new Date("2026-12-08T10:00:00.000Z");

    const floors = await getRoomsByFloor(at);

    expect(floors).toEqual([
      {
        floorNumber: 2,
        rooms: [
          {
            id: "r1",
            code: "Maadi Office-2-1",
            displayName: "Cairo",
            capacityLabel: "Up to 9 people",
            bookingType: "WHOLE_ROOM",
            equipment: [],
            status: "AVAILABLE",
            freeUntil: null,
            currentBooking: [],
            seats: null,
            seatAvailability: [],
          },
        ],
      },
    ]);
  });

  it("returns null freeUntil for SEAT_LEVEL rooms", async () => {
    const silentRoom: Room = {
      ...cairo,
      id: "r2",
      code: "Maadi Office-2-2",
      name: "Silent Room",
      bookingType: "SEAT_LEVEL",
    };

    vi.mocked(findActiveRooms).mockResolvedValue([silentRoom]);
    vi.mocked(findBookingsInRange).mockResolvedValue([]);
    vi.mocked(getSessionUser).mockResolvedValue(null);

    const floors = await getRoomsByFloor(new Date("2026-12-08T10:00:00.000Z"));

    expect(floors[0]?.rooms[0]?.freeUntil).toBeNull();
    expect(floors[0]?.rooms[0]?.seatAvailability).toEqual([]);
  });

  it("maps seat availability and aggregates from the same active seats", async () => {
    const silentRoom: Room = {
      ...cairo,
      id: "r2",
      code: "Maadi Office-2-2",
      name: "Silent Room",
      bookingType: "SEAT_LEVEL",
      seats: [
        { id: "s1", roomId: "r2", number: 1, isActive: true, equipment: [] },
        { id: "s2", roomId: "r2", number: 2, isActive: true, equipment: [] },
        { id: "s3", roomId: "r2", number: 3, isActive: false, equipment: [] },
      ],
    };

    vi.mocked(findActiveRooms).mockResolvedValue([silentRoom]);
    vi.mocked(findBookingsInRange).mockResolvedValue([
      {
        id: "b1",
        roomId: "r2",
        seatId: "s2",
        holderId: "user-other",
        startsAt: new Date("2026-12-08T09:00:00.000Z"),
        endsAt: new Date("2026-12-08T11:00:00.000Z"),
        status: "CONFIRMED",
        holder: { name: "Rawda", photoUrl: "/rawda.png" },
      },
      {
        id: "b2",
        roomId: "r2",
        seatId: "s3",
        holderId: "user-current",
        startsAt: new Date("2026-12-08T09:00:00.000Z"),
        endsAt: new Date("2026-12-08T11:00:00.000Z"),
        status: "CONFIRMED",
        holder: { name: "Alex", photoUrl: null },
      },
    ]);
    vi.mocked(getSessionUser).mockResolvedValue({
      id: "user-current",
      name: "Alex",
      email: "alex@example.com",
      role: "EMPLOYEE",
    });

    const floors = await getRoomsByFloor(new Date("2026-12-08T10:00:00.000Z"));
    const dto = floors[0]?.rooms[0];

    expect(dto?.seatAvailability).toEqual([
      { id: "s1", number: 1, state: "free" },
      {
        id: "s2",
        number: 2,
        state: "taken",
        holder: { name: "Rawda", photoUrl: "/rawda.png" },
      },
    ]);
    expect(dto?.seats).toEqual({ available: 1, total: 2 });
    expect(dto?.seats?.available).toBe(
      dto?.seatAvailability.filter((seat) => seat.state === "free").length,
    );
    expect(dto?.seats?.total).toBe(dto?.seatAvailability.length);
  });
});
