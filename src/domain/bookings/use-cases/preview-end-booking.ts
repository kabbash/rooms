import "server-only";

import { cancelOrEnd } from "@/domain/bookings/bookings.rules";
import { env } from "@/lib/env";
import { requireUser } from "@/repositories/auth/session";
import { findBookingById } from "@/repositories/bookings/queries/find-booking-by-id";

type PreviewResult =
  | { ok: true; endsAt: string }
  | { ok: false; error: string };

export async function previewEndBooking(
  bookingId: string,
): Promise<PreviewResult> {
  const user = await requireUser();
  const booking = await findBookingById(bookingId);

  if (!booking) {
    return { ok: false, error: "Booking not found." };
  }

  const decision = cancelOrEnd(booking, user, new Date(), env.OFFICE_TIMEZONE);

  if (decision.action !== "END_NOW") {
    return {
      ok: false,
      error:
        decision.action === "NOT_ALLOWED"
          ? decision.reason
          : "This booking cannot be ended early.",
    };
  }

  return { ok: true, endsAt: decision.endsAt.toISOString() };
}
