import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/domain/auth/auth.types";

vi.mock("@/repositories/auth/session", () => ({
  requireUser: vi.fn(),
}));

vi.mock("@/repositories/bookings/queries/find-upcoming-bookings", () => ({
  findUpcomingBookingsByHolder: vi.fn(),
}));

import { requireUser } from "@/repositories/auth/session";
import { findUpcomingBookingsByHolder } from "@/repositories/bookings/queries/find-upcoming-bookings";
import { getMyBookings } from "./get-my-bookings";

const user: CurrentUser = {
  id: "employee-1",
  name: "Dev Employee",
  email: "dev.employee@rooms.local",
  role: "EMPLOYEE",
};

const booking = {
  id: "booking-1",
  title: "Planning meeting",
  roomId: "room-1",
  seatId: null,
  startsAt: new Date("2026-12-23T09:00:00.000Z"),
  endsAt: new Date("2026-12-23T10:00:00.000Z"),
  room: {
    name: "Cairo",
    code: "Maadi Office-2-1",
    bookingType: "WHOLE_ROOM" as const,
    floor: {
      number: 2,
      name: "Floor 2",
    },
  },
  seat: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireUser).mockResolvedValue(user);
  vi.mocked(findUpcomingBookingsByHolder).mockResolvedValue([booking]);
});

describe("getMyBookings", () => {
  it("gets upcoming bookings for the authenticated holder", async () => {
    const result = await getMyBookings();

    expect(requireUser).toHaveBeenCalledOnce();
    expect(findUpcomingBookingsByHolder).toHaveBeenCalledWith(
      user.id,
      expect.any(Date),
    );
    expect(result).toEqual([
      {
        id: booking.id,
        title: booking.title,
        startsAt: booking.startsAt.toISOString(),
        endsAt: booking.endsAt.toISOString(),
        room: booking.room,
        seat: booking.seat,
      },
    ]);
  });

  it("returns an empty array when the user has no upcoming bookings", async () => {
    vi.mocked(findUpcomingBookingsByHolder).mockResolvedValue([]);

    await expect(getMyBookings()).resolves.toEqual([]);
  });

  it("does not fetch bookings if authentication fails", async () => {
    vi.mocked(requireUser).mockRejectedValue(new Error("Unauthenticated"));

    await expect(getMyBookings()).rejects.toThrow("Unauthenticated");
    expect(findUpcomingBookingsByHolder).not.toHaveBeenCalled();
  });
});
