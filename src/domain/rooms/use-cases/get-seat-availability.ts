import "server-only";
import { findActiveSeatsByRoom } from "@/repositories/rooms/queries/find-active-seats-by-room";
import { findSeatBookingsOverlapping } from "@/repositories/bookings/queries/find-seat-bookings-overlapping";
import { getSessionUser } from "@/repositories/auth/session";
import type { SeatWindowAvailabilityDto } from "@/domain/bookings/bookings.types";

export async function getSeatAvailability(
  roomId: string,
  startsAt: Date,
  endsAt: Date,
): Promise<SeatWindowAvailabilityDto[]> {
  const [seats, bookings, user] = await Promise.all([
    findActiveSeatsByRoom(roomId),
    findSeatBookingsOverlapping(roomId, startsAt, endsAt),
    getSessionUser(),
  ]);

  const bookingsBySeat = new Map<string, (typeof bookings)[number]>();

  for (const booking of bookings) {
    if (booking.seatId && !bookingsBySeat.has(booking.seatId)) {
      bookingsBySeat.set(booking.seatId, booking);
    }
  }

  return seats.map((seat) => {
    const booking = bookingsBySeat.get(seat.id);

    if (!booking) {
      return {
        id: seat.id,
        number: seat.number,
        equipment: seat.equipment,
        status: "FREE",
      };
    }

    return {
      id: seat.id,
      number: seat.number,
      equipment: seat.equipment,
      status: booking.holderId === user?.id ? "YOURS" : "HELD",
      booking: {
        holderName: booking.holder.name,
        holderPhotoUrl: booking.holder.photoUrl,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
      },
    };
  });
}
