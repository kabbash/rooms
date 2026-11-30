import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Booking } from "@/domain/bookings/bookings.types";

export const bookingSelect = {
  id: true,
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
