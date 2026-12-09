import "server-only";
import { db } from "@/lib/db";

export async function findBookingsInRange(at: Date, officeDayEnd: Date) {
  return db.booking.findMany({
    where: {
      status: "CONFIRMED",
      startsAt: { lt: officeDayEnd },
      endsAt: { gt: at },
    },
    select: {
      id: true,
      roomId: true,
      seatId: true,
      holderId: true,
      startsAt: true,
      endsAt: true,
      status: true,
      holder: {
        select: {
          name: true,
          photoUrl: true,
        },
      },
    },
  });
}
