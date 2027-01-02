"use server";

import { z } from "zod";
import type { OpenWindow } from "@/domain/bookings/bookings.rules";
import {
  getRoomOpenWindows,
  RoomOpenWindowsError,
} from "@/domain/bookings/use-cases/get-room-open-windows";

const GetRoomOpenWindowsInput = z.object({
  roomId: z.string().trim().min(1),
  day: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      const [year, month, day] = value.split("-").map(Number);
      const parsed = new Date(Date.UTC(year!, month! - 1, day!));
      return (
        parsed.getUTCFullYear() === year &&
        parsed.getUTCMonth() === month! - 1 &&
        parsed.getUTCDate() === day
      );
    }),
});

export type OpenWindowDto = {
  startsAt: string;
  endsAt: string;
};

export type GetRoomOpenWindowsResult =
  | {
      ok: true;
      windows: OpenWindowDto[];
      manualIntervals: OpenWindowDto[];
    }
  | { ok: false; error: string };

function toOpenWindowDto(window: OpenWindow): OpenWindowDto {
  return {
    startsAt: window.startsAt.toISOString(),
    endsAt: window.endsAt.toISOString(),
  };
}

export async function getRoomOpenWindowsAction(
  input: unknown,
): Promise<GetRoomOpenWindowsResult> {
  const parsed = GetRoomOpenWindowsInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  try {
    const availability = await getRoomOpenWindows(
      parsed.data.roomId,
      parsed.data.day,
    );
    return {
      ok: true,
      windows: availability.windows.map(toOpenWindowDto),
      manualIntervals: availability.manualIntervals.map(toOpenWindowDto),
    };
  } catch (error) {
    if (error instanceof RoomOpenWindowsError) {
      return { ok: false, error: error.message };
    }

    console.error("[Bookings] Failed to load room open windows", {
      operation: "getRoomOpenWindows",
      error,
    });
    return { ok: false, error: "Couldn't load available times. Please try again." };
  }
}
