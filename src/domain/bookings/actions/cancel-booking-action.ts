"use server";

import { revalidatePath } from "next/cache";
import type { Result } from "@/lib/result";
import { cancelBooking } from "@/domain/bookings/use-cases/cancel-booking";

export async function cancelBookingAction(bookingId: string): Promise<Result> {
  if (!bookingId.trim()) {
    return { ok: false, error: "Invalid request." };
  }

  const result = await cancelBooking(bookingId);

  if (result.ok) {
    revalidatePath("/");
    revalidatePath("/my-bookings");
  }

  return result;
}
