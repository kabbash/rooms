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

vi.mock("@/repositories/bookings/mutations/cancel-booking", () => ({
  cancelBooking: vi.fn(),
}));

import { cancelOrEnd } from "@/domain/bookings/bookings.rules";
import { requireUser } from "@/repositories/auth/session";
import { findBookingById } from "@/repositories/bookings/queries/find-booking-by-id";
import { cancelBooking as cancelBookingMutation } from "@/repositories/bookings/mutations/cancel-booking";
import { cancelBooking } from "./cancel-booking";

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
  vi.mocked(cancelOrEnd).mockReturnValue({ action: "CANCEL" });
});

describe("cancelBooking", () => {
  it("cancels an allowed booking", async () => {
    await expect(cancelBooking("booking-1")).resolves.toEqual({
      ok: true,
    });

    expect(findBookingById).toHaveBeenCalledWith("booking-1");
    expect(cancelBookingMutation).toHaveBeenCalledWith(
      "booking-1",
      expect.any(Date),
    );
  });

  it("returns an error when the booking does not exist", async () => {
    vi.mocked(findBookingById).mockResolvedValue(null);

    await expect(cancelBooking("missing")).resolves.toEqual({
      ok: false,
      error: "Booking not found.",
    });

    expect(cancelBookingMutation).not.toHaveBeenCalled();
  });

  it("rejects a booking that cannot be managed", async () => {
    vi.mocked(cancelOrEnd).mockReturnValue({
      action: "NOT_ALLOWED",
      reason: "You can only manage your own bookings.",
    });

    await expect(cancelBooking("booking-1")).resolves.toEqual({
      ok: false,
      error: "You can only manage your own bookings.",
    });

    expect(cancelBookingMutation).not.toHaveBeenCalled();
  });

  it("rejects cancellation when the booking should be ended early instead", async () => {
    vi.mocked(cancelOrEnd).mockReturnValue({
      action: "END_NOW",
      endsAt: new Date("2026-12-28T10:15:00Z"),
    });

    await expect(cancelBooking("booking-1")).resolves.toEqual({
      ok: false,
      error: "This booking cannot be cancelled now.",
    });

    expect(cancelBookingMutation).not.toHaveBeenCalled();
  });
});
