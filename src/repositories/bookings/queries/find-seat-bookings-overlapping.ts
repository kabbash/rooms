import "server-only";
import { db } from "@/lib/db";

export async function findSeatBookingsOverlapping(
  roomId: string,
  startsAt: Date,
  endsAt: Date,
) {
  return db.booking.findMany({
    where: {
      roomId,
      status: "CONFIRMED",
      seatId: { not: null },
      startsAt: { lt: endsAt },
      endsAt: { gt: startsAt },
    },
    orderBy: { startsAt: "asc" },
    select: {
      seatId: true,
      holderId: true,
      startsAt: true,
      endsAt: true,
      holder: {
        select: {
          name: true,
          photoUrl: true,
        },
      },
    },
  });
}
