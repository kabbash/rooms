import "server-only";

import { cancelOrEnd } from "@/domain/bookings/bookings.rules";
import { env } from "@/lib/env";
import { requireUser } from "@/repositories/auth/session";
import { findBookingById } from "@/repositories/bookings/queries/find-booking-by-id";
import { setBookingEnd } from "@/repositories/bookings/mutations/set-booking-end";
import type { Result } from "@/lib/result";

export async function endBookingNow(bookingId: string): Promise<Result> {
  const user = await requireUser();

  const booking = await findBookingById(bookingId);
  if (!booking) return { ok: false, error: "Booking not found." };

  const now = new Date();
  const decision = cancelOrEnd(booking, user, now, env.OFFICE_TIMEZONE);

  if (decision.action === "NOT_ALLOWED") {
    return { ok: false, error: decision.reason };
  }

  if (decision.action !== "END_NOW") {
    return { ok: false, error: "This booking cannot be ended early." };
  }

  await setBookingEnd(bookingId, decision.endsAt);

  return { ok: true };
}
