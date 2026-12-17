import { beforeEach, describe, expect, it, vi } from "vitest";
import { SlotTakenError } from "@/domain/bookings/bookings.types";
import { db } from "@/lib/db";
import { createBookingIfFree } from "./create-booking-if-free";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  transactionBookingCreate: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: { $transaction: mocks.transaction },
}));

const startsAt = new Date("2026-12-17T08:00:00.000Z");
const endsAt = new Date("2026-12-17T09:00:00.000Z");

const createdRow = (title: string | null, seatId: string | null = null) => ({
  id: "booking-1",
  title,
  roomId: "room-1",
  seatId,
  holderId: "holder-1",
  createdById: "creator-1",
  startsAt,
  endsAt,
  status: "CONFIRMED" as const,
  createdAt: startsAt,
  updatedAt: startsAt,
  cancelledAt: null,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.transaction.mockImplementation(
    async (callback: (tx: never) => unknown) =>
      callback({ booking: { create: mocks.transactionBookingCreate } } as never),
  );
});

describe("createBookingIfFree", () => {
  it("creates and returns a booking with its title", async () => {
    mocks.transactionBookingCreate.mockResolvedValue(
      createdRow("Planning", "seat-1"),
    );

    const result = await createBookingIfFree({
      roomId: "room-1",
      seatId: "seat-1",
      holderId: "holder-1",
      createdById: "creator-1",
      startsAt,
      endsAt,
      title: "Planning",
    });

    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.transactionBookingCreate).toHaveBeenCalledWith({
      data: {
        roomId: "room-1",
        seatId: "seat-1",
        holderId: "holder-1",
        createdById: "creator-1",
        startsAt,
        endsAt,
        title: "Planning",
      },
      select: expect.objectContaining({ title: true }),
    });
    expect(result.title).toBe("Planning");
  });

  it("stores and returns null when the title is omitted", async () => {
    mocks.transactionBookingCreate.mockResolvedValue(createdRow(null));

    const result = await createBookingIfFree({
      roomId: "room-1",
      holderId: "holder-1",
      createdById: "creator-1",
      startsAt,
      endsAt,
    });

    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.transactionBookingCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ title: null }),
      }),
    );
    expect(result.title).toBeNull();
  });

  it("stores null when the title is explicitly null", async () => {
    mocks.transactionBookingCreate.mockResolvedValue(createdRow(null));

    await createBookingIfFree({
      roomId: "room-1",
      holderId: "holder-1",
      createdById: "creator-1",
      startsAt,
      endsAt,
      title: null,
    });

    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.transactionBookingCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ title: null }),
      }),
    );
  });

  it("maps PostgreSQL exclusion conflicts to SlotTakenError", async () => {
    mocks.transactionBookingCreate.mockRejectedValue({
      cause: { originalCode: "23P01" },
    });

    await expect(
      createBookingIfFree({
        roomId: "room-1",
        holderId: "holder-1",
        createdById: "creator-1",
        startsAt,
        endsAt,
      }),
    ).rejects.toBeInstanceOf(SlotTakenError);
    expect(db.$transaction).toHaveBeenCalledOnce();
  });
});
