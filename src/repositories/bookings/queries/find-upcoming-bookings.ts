import "server-only";
import { db } from "@/lib/db";

export async function findUpcomingBookingsByHolder(
  holderId: string,
  now: Date,
) {
  return db.booking.findMany({
    where: {
      holderId,
      status: "CONFIRMED",
      endsAt: { gt: now },
    },
    orderBy: {
      startsAt: "asc",
    },
    select: {
      id: true,
      title: true,
      startsAt: true,
      endsAt: true,
      roomId: true,
      seatId: true,
      room: {
        select: {
          name: true,
          code: true,
          bookingType: true,
          floor: {
            select: {
              number: true,
              name: true,
            },
          },
        },
      },
      seat: {
        select: {
          number: true,
        },
      },
    },
  });
}
