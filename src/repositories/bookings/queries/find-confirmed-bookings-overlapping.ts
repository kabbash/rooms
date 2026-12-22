import "server-only";
import type { Booking } from "@/domain/bookings/bookings.types";
import { db } from "@/lib/db";
import { bookingSelect, toBooking } from "../utils";

/** Finds confirmed bookings overlapping the requested half-open time range. */
export async function findConfirmedBookingsOverlapping(
  roomId: string,
  startsAt: Date,
  endsAt: Date,
): Promise<Booking[]> {
  const rows = await db.booking.findMany({
    where: {
      roomId,
      status: "CONFIRMED",
      startsAt: { lt: endsAt },
      endsAt: { gt: startsAt },
    },
    select: bookingSelect,
  });

  return rows.map(toBooking);
}
