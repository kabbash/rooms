import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Booking } from "@/domain/bookings/bookings.types";
import type { CurrentUser } from "@/domain/auth/auth.types";

vi.mock("@/domain/bookings/bookings.rules", () => ({
  cancelOrEnd: vi.fn(),
}));

vi.mock("@/lib/env", () => ({
  env: { OFFICE_TIMEZONE: "Africa/Cairo" },
}));

vi.mock("@/repositories/auth/session", () => ({
  requireUser: vi.fn(),
}));

vi.mock("@/repositories/bookings/queries/find-booking-by-id", () => ({
  findBookingById: vi.fn(),
}));

vi.mock("@/repositories/bookings/mutations/set-booking-end", () => ({
  setBookingEnd: vi.fn(),
}));

import { cancelOrEnd } from "@/domain/bookings/bookings.rules";
import { requireUser } from "@/repositories/auth/session";
import { findBookingById } from "@/repositories/bookings/queries/find-booking-by-id";
import { setBookingEnd } from "@/repositories/bookings/mutations/set-booking-end";
import { endBookingNow } from "./end-booking-now";

const user: CurrentUser = {
  id: "employee-1",
  name: "Dev Employee",
  email: "dev.employee@rooms.local",
  role: "EMPLOYEE",
};

const booking: Booking = {
  id: "booking-1",
  title: null,
  roomId: "room-1",
  seatId: null,
  holderId: user.id,
  createdById: user.id,
  startsAt: new Date("2026-12-28T10:00:00Z"),
  endsAt: new Date("2026-12-28T11:00:00Z"),
  status: "CONFIRMED",
  createdAt: new Date("2026-12-28T09:00:00Z"),
  updatedAt: new Date("2026-12-28T09:00:00Z"),
  cancelledAt: null,
};

beforeEach(() => {
  vi.clearAllMocks();

  vi.mocked(requireUser).mockResolvedValue(user);
  vi.mocked(findBookingById).mockResolvedValue(booking);
});

describe("endBookingNow", () => {
  it("ends an allowed booking at the calculated time", async () => {
    const endsAt = new Date("2026-12-28T10:15:00Z");

    vi.mocked(cancelOrEnd).mockReturnValue({
      action: "END_NOW",
      endsAt,
    });

    await expect(endBookingNow("booking-1")).resolves.toEqual({
      ok: true,
    });

    expect(setBookingEnd).toHaveBeenCalledWith("booking-1", endsAt);
  });

  it("returns an error when the booking does not exist", async () => {
    vi.mocked(findBookingById).mockResolvedValue(null);

    await expect(endBookingNow("missing")).resolves.toEqual({
      ok: false,
      error: "Booking not found.",
    });

    expect(setBookingEnd).not.toHaveBeenCalled();
  });

  it("rejects a booking that cannot be managed", async () => {
    vi.mocked(cancelOrEnd).mockReturnValue({
      action: "NOT_ALLOWED",
      reason: "You can only manage your own bookings.",
    });

    await expect(endBookingNow("booking-1")).resolves.toEqual({
      ok: false,
      error: "You can only manage your own bookings.",
    });

    expect(setBookingEnd).not.toHaveBeenCalled();
  });

  it("rejects ending when the booking should be cancelled instead", async () => {
    vi.mocked(cancelOrEnd).mockReturnValue({ action: "CANCEL" });

    await expect(endBookingNow("booking-1")).resolves.toEqual({
      ok: false,
      error: "This booking cannot be ended early.",
    });

    expect(setBookingEnd).not.toHaveBeenCalled();
  });
});
