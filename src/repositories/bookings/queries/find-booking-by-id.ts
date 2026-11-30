import "server-only";
import { db } from "@/lib/db";
import type { Booking } from "@/domain/bookings/bookings.types";
import { bookingSelect, toBooking } from "../utils";

/** One booking. `null` when the id does not exist. */
export async function findBookingById(
  bookingId: string,
): Promise<Booking | null> {
  const row = await db.booking.findUnique({
    where: { id: bookingId },
    select: bookingSelect,
  });

  return row ? toBooking(row) : null;
}
