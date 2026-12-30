import "server-only";
import type { Booking } from "@/domain/bookings/bookings.types";
import { db } from "@/lib/db";
import { bookingSelect, mapBookingError, toBooking } from "../utils";

export async function setBookingEnd(
  bookingId: string,
  endsAt: Date,
): Promise<Booking> {
  try {
    const row = await db.booking.update({
      where: { id: bookingId },
      data: {
        endsAt,
      },
      select: bookingSelect,
    });

    return toBooking(row);
  } catch (error) {
    mapBookingError(error);
  }
}
