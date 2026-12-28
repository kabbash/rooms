import "server-only";
import { db } from "@/lib/db";
import type { Seat } from "@/domain/rooms/rooms.types";
import { seatSelect, toSeat } from "../utils";

export async function findActiveSeatsByRoom(roomId: string): Promise<Seat[]> {
  const rows = await db.seat.findMany({
    where: { roomId, isActive: true },
    select: seatSelect,
    orderBy: { number: "asc" },
  });

  return rows.map(toSeat);
}
