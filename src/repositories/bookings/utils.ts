import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Booking } from "@/domain/bookings/bookings.types";
import { SlotTakenError } from "@/domain/bookings/bookings.types";

export const bookingSelect = {
  id: true,
  title: true,
  roomId: true,
  seatId: true,
  holderId: true,
  createdById: true,
  startsAt: true,
  endsAt: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  cancelledAt: true,
} satisfies Prisma.BookingSelect;

type BookingRow = Prisma.BookingGetPayload<{
  select: typeof bookingSelect;
}>;

export function toBooking(row: BookingRow): Booking {
  return {
    id: row.id,
    title: row.title,
    roomId: row.roomId,
    seatId: row.seatId,
    holderId: row.holderId,
    createdById: row.createdById,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    cancelledAt: row.cancelledAt,
  };
}

export function mapBookingError(error: unknown): never {
  if (typeof error === "object" && error !== null) {
    const cause = "cause" in error ? error.cause : undefined;

    if (
      typeof cause === "object" &&
      cause !== null &&
      "originalCode" in cause &&
      cause.originalCode === "23P01"
    ) {
      throw new SlotTakenError();
    }
  }

  throw error;
}
