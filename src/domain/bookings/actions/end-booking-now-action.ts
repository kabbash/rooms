"use server";

import { revalidatePath } from "next/cache";
import type { Result } from "@/lib/result";
import { endBookingNow } from "@/domain/bookings/use-cases/end-booking-now";

export async function endBookingNowAction(bookingId: string): Promise<Result> {
  if (!bookingId.trim()) {
    return { ok: false, error: "Invalid request." };
  }

  const result = await endBookingNow(bookingId);

  if (result.ok) {
    revalidatePath("/");
    revalidatePath("/my-bookings");
  }

  return result;
}
