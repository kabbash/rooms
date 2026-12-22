import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Room } from "@/domain/rooms/rooms.types";
import type { CurrentUser } from "@/domain/auth/auth.types";
import { SlotTakenError } from "@/domain/bookings/bookings.types";

vi.mock("@/domain/bookings/bookings.rules", () => ({
  canBook: vi.fn(),
}));
vi.mock("@/lib/env", () => ({ env: { OFFICE_TIMEZONE: "Africa/Cairo" } }));
vi.mock("@/repositories/auth/queries/find-user-by-id", () => ({
  findUserById: vi.fn(),
}));
vi.mock("@/repositories/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/repositories/bookings/mutations/create-booking-if-free", () => ({
  createBookingIfFree: vi.fn(),
}));
vi.mock(
  "@/repositories/bookings/queries/find-confirmed-bookings-overlapping",
  () => ({ findConfirmedBookingsOverlapping: vi.fn() }),
);
vi.mock("@/repositories/rooms/queries/find-room-by-id", () => ({
  findRoomById: vi.fn(),
}));

import { canBook } from "@/domain/bookings/bookings.rules";
import { findUserById } from "@/repositories/auth/queries/find-user-by-id";
import { requireUser } from "@/repositories/auth/session";
import { createBookingIfFree } from "@/repositories/bookings/mutations/create-booking-if-free";
import { findConfirmedBookingsOverlapping } from "@/repositories/bookings/queries/find-confirmed-bookings-overlapping";
import { findRoomById } from "@/repositories/rooms/queries/find-room-by-id";
import { bookRoom } from "./book-room";

const actor: CurrentUser = {
  id: "employee-1",
  name: "Dev Employee",
  email: "dev.employee@rooms.local",
  role: "EMPLOYEE",
};

const admin: CurrentUser = {
  id: "admin-1",
  name: "Dev Admin",
  email: "dev.admin@rooms.local",
  role: "ADMIN",
};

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

const startsAt = new Date("2026-12-18T08:00:00.000Z");
const endsAt = new Date("2026-12-18T09:00:00.000Z");
const validInput = {
  roomId: room.id,
  startsAt,
  endsAt,
};

const createdBooking = (
  title: string | null,
  holderId = actor.id,
  createdById = actor.id,
) => ({
  id: "booking-1",
  title,
  roomId: room.id,
  seatId: null,
  holderId,
  createdById,
  startsAt,
  endsAt,
  status: "CONFIRMED" as const,
  createdAt: startsAt,
  updatedAt: startsAt,
  cancelledAt: null,
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireUser).mockResolvedValue(actor);
  vi.mocked(findRoomById).mockResolvedValue(room);
  vi.mocked(findUserById).mockResolvedValue({
    ...actor,
    id: "employee-2",
    name: "Other Employee",
    email: "other@example.com",
  });
  vi.mocked(findConfirmedBookingsOverlapping).mockResolvedValue([]);
  vi.mocked(canBook).mockReturnValue({ ok: true });
  vi.mocked(createBookingIfFree).mockResolvedValue(createdBooking(null));
});

describe("bookRoom", () => {
  it("creates a titled booking and returns the booking DTO", async () => {
    vi.mocked(createBookingIfFree).mockResolvedValue(
      createdBooking("Planning meeting"),
    );

    const result = await bookRoom({ ...validInput, title: "Planning meeting" });

    expect(findConfirmedBookingsOverlapping).toHaveBeenCalledWith(
      room.id,
      startsAt,
      endsAt,
    );
    expect(createBookingIfFree).toHaveBeenCalledWith({
      roomId: room.id,
      seatId: null,
      holderId: actor.id,
      createdById: actor.id,
      startsAt,
      endsAt,
      title: "Planning meeting",
    });
    expect(result).toEqual({
      ok: true,
      booking: {
        id: "booking-1",
        title: "Planning meeting",
        roomId: room.id,
        seatId: null,
        holderId: actor.id,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        status: "CONFIRMED",
      },
    });
  });

  it("creates an untitled booking with a null title", async () => {
    const result = await bookRoom(validInput);

    expect(createBookingIfFree).toHaveBeenCalledWith(
      expect.objectContaining({ title: null }),
    );
    expect(result).toMatchObject({ ok: true, booking: { title: null } });
  });

  it("defaults the holder to the authenticated user without another lookup", async () => {
    await bookRoom(validInput);

    expect(findUserById).not.toHaveBeenCalled();
    expect(createBookingIfFree).toHaveBeenCalledWith(
      expect.objectContaining({ holderId: actor.id }),
    );
  });

  it("allows an authorized on-behalf booking and records the actor as creator", async () => {
    vi.mocked(requireUser).mockResolvedValue(admin);
    vi.mocked(createBookingIfFree).mockResolvedValue(
      createdBooking(null, "employee-2", admin.id),
    );

    await expect(
      bookRoom({ ...validInput, holderId: "employee-2" }),
    ).resolves.toMatchObject({ ok: true });

    expect(findUserById).toHaveBeenCalledWith("employee-2");
    expect(createBookingIfFree).toHaveBeenCalledWith(
      expect.objectContaining({
        holderId: "employee-2",
        createdById: admin.id,
      }),
    );
  });

  it.each([
    ["an existing user", "employee-2", true],
    ["a missing user", "missing-user", false],
  ])(
    "rejects an employee booking for %s before looking up the holder",
    async (_description, holderId, holderExists) => {
      vi.mocked(findUserById).mockResolvedValue(
        holderExists
          ? {
              ...actor,
              id: holderId,
              name: "Other Employee",
              email: "other@example.com",
            }
          : null,
      );
      vi.mocked(canBook).mockReturnValue({
        ok: false,
        reason: "You can only book for yourself.",
      });

      await expect(bookRoom({ ...validInput, holderId })).resolves.toEqual({
        ok: false,
        error: "You can only book for yourself.",
      });

      expect(canBook).toHaveBeenCalledOnce();
      expect(findUserById).not.toHaveBeenCalled();
      expect(createBookingIfFree).not.toHaveBeenCalled();
    },
  );

  it.each([
    "The end time must be after the start time.",
    "Bookings must be between 08:00 and 20:00.",
    "Pick a start time from 14:15 onward.",
    "This room isn't available for booking.",
    "Pick a seat in the Silent Room.",
    "You can only book for yourself.",
    "This room is already booked from 14:30 – 15:30.",
  ])("passes through canBook failure: %s", async (reason) => {
    vi.mocked(canBook).mockReturnValue({ ok: false, reason });

    await expect(bookRoom(validInput)).resolves.toEqual({
      ok: false,
      error: reason,
    });
    expect(createBookingIfFree).not.toHaveBeenCalled();
  });

  it("returns the unknown-holder message when a requested holder does not exist", async () => {
    vi.mocked(requireUser).mockResolvedValue(admin);
    vi.mocked(findUserById).mockResolvedValue(null);
    vi.mocked(canBook).mockReturnValue({ ok: true });

    await expect(
      bookRoom({ ...validInput, holderId: "missing-user" }),
    ).resolves.toEqual({
      ok: false,
      error: "We couldn't find that person.",
    });
    expect(canBook).toHaveBeenCalledOnce();
    expect(createBookingIfFree).not.toHaveBeenCalled();
  });

  it("returns a title field validation error for titles longer than 100 characters", async () => {
    const result = await bookRoom({
      ...validInput,
      title: "x".repeat(101),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("title:");
    }
    expect(findRoomById).not.toHaveBeenCalled();
  });

  it("returns a friendly conflict when the exclusion constraint rejects the insert", async () => {
    vi.mocked(createBookingIfFree).mockRejectedValue(new SlotTakenError());

    await expect(bookRoom(validInput)).resolves.toEqual({
      ok: false,
      error: "Someone just booked this slot. Pick another time.",
    });
  });
});
