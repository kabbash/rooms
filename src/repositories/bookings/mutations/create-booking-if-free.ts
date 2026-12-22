import "server-only";
import type { Booking } from "@/domain/bookings/bookings.types";
import { db } from "@/lib/db";
import { bookingSelect, mapBookingError, toBooking } from "../utils";

type CreateBookingIfFreeInput = {
  roomId: string;
  seatId?: string | null;
  holderId: string;
  createdById: string;
  startsAt: Date;
  endsAt: Date;
  title?: string | null;
};

export async function createBookingIfFree(
  input: CreateBookingIfFreeInput,
): Promise<Booking> {
  try {
    return await db.$transaction(async (tx) => {
      const row = await tx.booking.create({
        data: {
          roomId: input.roomId,
          seatId: input.seatId ?? null,
          holderId: input.holderId,
          createdById: input.createdById,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          title: input.title ?? null,
        },
        select: bookingSelect,
      });

      return toBooking(row);
    });
  } catch (error) {
    mapBookingError(error);
  }
}
