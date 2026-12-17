import "server-only";
import { canBook } from "@/domain/bookings/bookings.rules";
import {
  BookRoomInput,
  SlotTakenError,
  type BookingRowDto,
} from "@/domain/bookings/bookings.types";
import { findUserById } from "@/repositories/auth/queries/find-user-by-id";
import { requireUser } from "@/repositories/auth/session";
import { createBookingIfFree } from "@/repositories/bookings/mutations/create-booking-if-free";
import { findConfirmedBookingsOverlapping } from "@/repositories/bookings/queries/find-confirmed-bookings-overlapping";
import { findRoomById } from "@/repositories/rooms/queries/find-room-by-id";
import { env } from "@/lib/env";

export type BookRoomResult =
  | { ok: true; booking: BookingRowDto }
  | { ok: false; error: string };

function validationError(issues: { path: PropertyKey[]; message: string }[]) {
  return issues
    .map((issue) => {
      const field = issue.path.map(String).join(".");
      return field ? `${field}: ${issue.message}` : issue.message;
    })
    .join("; ");
}

export async function bookRoom(input: unknown): Promise<BookRoomResult> {
  const actor = await requireUser();
  const parsed = BookRoomInput.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: validationError(parsed.error.issues) };
  }

  const request = {
    ...parsed.data,
    holderId: parsed.data.holderId ?? actor.id,
  };

  const room = await findRoomById(request.roomId);
  if (!room) return { ok: false, error: "Room not found." };

  const existing = await findConfirmedBookingsOverlapping(
    request.roomId,
    request.startsAt,
    request.endsAt,
  );
  const check = canBook({
    request,
    room,
    existing,
    user: actor,
    now: new Date(),
    tz: env.OFFICE_TIMEZONE,
  });

  if (!check.ok) return { ok: false, error: check.reason };

  // Check authorization before revealing whether another user's ID exists.
  const holder =
    request.holderId === actor.id
      ? actor
      : await findUserById(request.holderId);

  if (!holder) {
    return { ok: false, error: "We couldn't find that person." };
  }

  try {
    const booking = await createBookingIfFree({
      roomId: request.roomId,
      seatId: request.seatId ?? null,
      holderId: request.holderId,
      createdById: actor.id,
      startsAt: request.startsAt,
      endsAt: request.endsAt,
      title: request.title ?? null,
    });

    return {
      ok: true,
      booking: {
        id: booking.id,
        title: booking.title,
        roomId: booking.roomId,
        seatId: booking.seatId,
        holderId: booking.holderId,
        startsAt: booking.startsAt.toISOString(),
        endsAt: booking.endsAt.toISOString(),
        status: booking.status,
      },
    };
  } catch (error) {
    if (error instanceof SlotTakenError) {
      return {
        ok: false,
        error: "Someone just booked this slot. Pick another time.",
      };
    }

    throw error;
  }
}
