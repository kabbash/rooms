import "server-only";
import type { Booking } from "@/domain/bookings/bookings.types";
import { db } from "@/lib/db";
import { bookingSelect, mapBookingError, toBooking } from "../utils";

type CreateBookingInput = {
  roomId: string;
  seatId?: string | null;
  holderId: string;
  createdById: string;
  startsAt: Date;
  endsAt: Date;
};

export async function createBooking(
  input: CreateBookingInput,
): Promise<Booking> {
  try {
    const row = await db.booking.create({
      data: {
        roomId: input.roomId,
        seatId: input.seatId ?? null,
        holderId: input.holderId,
        createdById: input.createdById,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
      },
      select: bookingSelect,
    });

    return toBooking(row);
  } catch (error) {
    mapBookingError(error);
  }
}
