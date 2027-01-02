import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Room } from "@/domain/rooms/rooms.types";

vi.mock("@/lib/env", () => ({ env: { OFFICE_TIMEZONE: "Africa/Cairo" } }));
vi.mock("@/repositories/bookings/queries/find-confirmed-bookings-overlapping", () => ({
  findConfirmedBookingsOverlapping: vi.fn(),
}));
vi.mock("@/repositories/rooms/queries/find-room-by-id", () => ({
  findRoomById: vi.fn(),
}));

import * as bookingRules from "@/domain/bookings/bookings.rules";
import { findConfirmedBookingsOverlapping } from "@/repositories/bookings/queries/find-confirmed-bookings-overlapping";
import { findRoomById } from "@/repositories/rooms/queries/find-room-by-id";
import { fromOfficeLocal, OFFICE_HOURS, officeDayRange } from "@/lib/time";
import { getRoomOpenWindows } from "./get-room-open-windows";

const timezone = "Africa/Cairo";
const now = new Date("2026-12-22T12:00:00.000Z");
const futureDay = "2026-12-23";

const room: Room = {
  id: "room-1",
  code: "Maadi Office-2-1",
  name: "Cairo",
  capacity: 9,
  bookingType: "WHOLE_ROOM",
  floorNumber: 2,
  isActive: true,
  equipment: [],
  seats: [],
};

const booking = {
  id: "booking-1",
  title: null,
  roomId: room.id,
  seatId: null,
  holderId: "holder-1",
  createdById: "holder-1",
  startsAt: fromOfficeLocal(futureDay, "09:00", timezone),
  endsAt: fromOfficeLocal(futureDay, "10:00", timezone),
  status: "CONFIRMED" as const,
  createdAt: now,
  updatedAt: now,
  cancelledAt: null,
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  vi.clearAllMocks();
  vi.mocked(findRoomById).mockResolvedValue(room);
  vi.mocked(findConfirmedBookingsOverlapping).mockResolvedValue([]);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("getRoomOpenWindows", () => {
  it("returns 24 windows for a future office day with no bookings", async () => {
    const availability = await getRoomOpenWindows(room.id, futureDay);

    expect(availability.windows).toHaveLength(24);
    expect(availability.manualIntervals).toHaveLength(48);
    expect(findConfirmedBookingsOverlapping).toHaveBeenCalledOnce();
  });

  it("derives both window sizes from the same confirmed booking query", async () => {
    vi.mocked(findConfirmedBookingsOverlapping).mockResolvedValue([booking]);
    const openWindowsSpy = vi.spyOn(bookingRules, "openWindows");
    const manualIntervalsSpy = vi.spyOn(bookingRules, "openManualIntervals");

    const availability = await getRoomOpenWindows(room.id, futureDay);

    expect(availability.windows).toHaveLength(22);
    expect(availability.windows.map((window) => window.startsAt.toISOString())).not.toContain(
      booking.startsAt.toISOString(),
    );
    expect(availability.windows.map((window) => window.startsAt.toISOString())).not.toContain(
      fromOfficeLocal(futureDay, "09:30", timezone).toISOString(),
    );
    expect(availability.manualIntervals).not.toContainEqual({
      startsAt: fromOfficeLocal(futureDay, "09:00", timezone),
      endsAt: fromOfficeLocal(futureDay, "09:15", timezone),
    });
    expect(openWindowsSpy).toHaveBeenLastCalledWith({
      bookings: [booking],
      day: futureDay,
      now,
      tz: timezone,
      length: 30,
    });
    expect(manualIntervalsSpy).toHaveBeenLastCalledWith({
      bookings: [booking],
      day: futureDay,
      now,
      tz: timezone,
    });
    expect(findConfirmedBookingsOverlapping).toHaveBeenCalledOnce();
  });

  it("keeps a valid quarter-hour interval before a booking that starts at 08:20", async () => {
    vi.mocked(findConfirmedBookingsOverlapping).mockResolvedValue([
      {
        ...booking,
        startsAt: fromOfficeLocal(futureDay, "08:20", timezone),
        endsAt: fromOfficeLocal(futureDay, "09:00", timezone),
      },
    ]);

    const { manualIntervals } = await getRoomOpenWindows(room.id, futureDay);

    expect(manualIntervals).toContainEqual({
      startsAt: fromOfficeLocal(futureDay, "08:00", timezone),
      endsAt: fromOfficeLocal(futureDay, "08:15", timezone),
    });
    expect(manualIntervals).not.toContainEqual({
      startsAt: fromOfficeLocal(futureDay, "08:15", timezone),
      endsAt: fromOfficeLocal(futureDay, "08:30", timezone),
    });
  });

  it("allows a manual interval that begins exactly when a booking ends", async () => {
    vi.mocked(findConfirmedBookingsOverlapping).mockResolvedValue([
      {
        ...booking,
        startsAt: fromOfficeLocal(futureDay, "08:00", timezone),
        endsAt: fromOfficeLocal(futureDay, "08:15", timezone),
      },
    ]);

    const { manualIntervals } = await getRoomOpenWindows(room.id, futureDay);

    expect(manualIntervals).toContainEqual({
      startsAt: fromOfficeLocal(futureDay, "08:15", timezone),
      endsAt: fromOfficeLocal(futureDay, "08:30", timezone),
    });
  });

  it("queries bookings when only a manual interval can remain today", async () => {
    vi.setSystemTime(new Date("2026-12-22T17:40:00.000Z")); // 19:40 in Cairo

    const availability = await getRoomOpenWindows(room.id, "2026-12-22");

    expect(availability.windows).toEqual([]);
    expect(availability.manualIntervals).toEqual([
      {
        startsAt: fromOfficeLocal("2026-12-22", "19:45", timezone),
        endsAt: fromOfficeLocal("2026-12-22", "20:00", timezone),
      },
    ]);
    expect(findConfirmedBookingsOverlapping).toHaveBeenCalledOnce();
  });

  it("queries the requested room for bookings overlapping the selected office day", async () => {
    const officeDay = officeDayRange(
      fromOfficeLocal(futureDay, OFFICE_HOURS.start, timezone),
      timezone,
    );

    await getRoomOpenWindows(room.id, futureDay);

    expect(findConfirmedBookingsOverlapping).toHaveBeenCalledWith(
      room.id,
      officeDay.start,
      officeDay.end,
    );
  });

  it("throws the existing not-found message when the room does not exist", async () => {
    vi.mocked(findRoomById).mockResolvedValue(null);

    await expect(getRoomOpenWindows("missing-room", futureDay)).rejects.toThrow(
      "Room not found.",
    );
    expect(findConfirmedBookingsOverlapping).not.toHaveBeenCalled();
  });

  it("rejects seat-level rooms before querying bookings", async () => {
    vi.mocked(findRoomById).mockResolvedValue({
      ...room,
      bookingType: "SEAT_LEVEL",
    });

    await expect(getRoomOpenWindows(room.id, futureDay)).rejects.toThrow(
      "Only ordinary meeting rooms can use this booking panel.",
    );
    expect(findConfirmedBookingsOverlapping).not.toHaveBeenCalled();
  });

  it("rejects inactive ordinary rooms before querying bookings", async () => {
    vi.mocked(findRoomById).mockResolvedValue({ ...room, isActive: false });

    await expect(getRoomOpenWindows(room.id, futureDay)).rejects.toThrow(
      "This room isn't available for booking.",
    );
    expect(findConfirmedBookingsOverlapping).not.toHaveBeenCalled();
  });

  it("returns no windows for a past day without querying bookings", async () => {
    const availability = await getRoomOpenWindows(room.id, "2026-12-21");

    expect(availability).toEqual({ windows: [], manualIntervals: [] });
    expect(findConfirmedBookingsOverlapping).not.toHaveBeenCalled();
  });

  it("skips the bookings query when today is past office closing time", async () => {
    vi.setSystemTime(new Date("2026-12-22T18:01:00.000Z"));

    const availability = await getRoomOpenWindows(room.id, "2026-12-22");

    expect(availability).toEqual({ windows: [], manualIntervals: [] });
    expect(findConfirmedBookingsOverlapping).not.toHaveBeenCalled();
  });

  it("rejects an invalid office date before querying the room or bookings", async () => {
    await expect(getRoomOpenWindows(room.id, "2026-02-30")).rejects.toThrow(
      "Invalid office date or time",
    );
    expect(findRoomById).not.toHaveBeenCalled();
    expect(findConfirmedBookingsOverlapping).not.toHaveBeenCalled();
  });
});
