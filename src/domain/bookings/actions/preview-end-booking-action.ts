"use server";

import { previewEndBooking } from "@/domain/bookings/use-cases/preview-end-booking";

export async function previewEndBookingAction(bookingId: string) {
  if (!bookingId.trim()) {
    return { ok: false as const, error: "Invalid request." };
  }

  return previewEndBooking(bookingId);
}
