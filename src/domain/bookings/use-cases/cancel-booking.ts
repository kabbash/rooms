import "server-only";

import { cancelOrEnd } from "../bookings.rules";
import { requireUser } from "@/repositories/auth/session";
import { findBookingById } from "@/repositories/bookings/queries/find-booking-by-id";
import { cancelBooking as cancelBookingMutation } from "@/repositories/bookings/mutations/cancel-booking";
import { env } from "@/lib/env";
import type { Result } from "@/lib/result";

export async function cancelBooking(bookingId: string): Promise<Result> {
  const user = await requireUser();

  const booking = await findBookingById(bookingId);
  if (!booking) return { ok: false, error: "Booking not found." };

  const decision = cancelOrEnd(booking, user, new Date(), env.OFFICE_TIMEZONE);

  if (decision.action === "NOT_ALLOWED") {
    return { ok: false, error: decision.reason };
  }

  if (decision.action !== "CANCEL") {
    return { ok: false, error: "This booking cannot be cancelled now." };
  }

  await cancelBookingMutation(bookingId, new Date());

  return { ok: true };
}
