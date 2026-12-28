import "server-only";
import type { MyBookingDto } from "@/domain/bookings/bookings.types";
import { requireUser } from "@/repositories/auth/session";
import { findUpcomingBookingsByHolder } from "@/repositories/bookings/queries/find-upcoming-bookings";

export async function getMyBookings(): Promise<MyBookingDto[]> {
  const user = await requireUser();
  const now = new Date();

  const bookings = await findUpcomingBookingsByHolder(user.id, now);

  return bookings.map((booking) => ({
    id: booking.id,
    title: booking.title,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    room: booking.room,
    seat: booking.seat,
  }));
}
