"use server";

import type { FloorDto } from "@/domain/rooms/rooms.types";
import { getRoomsByFloor } from "@/domain/rooms/use-cases/get-rooms-by-floor";

export type RefreshRoomsResult =
  | { ok: true; floors: FloorDto[] }
  | { ok: false };

export async function refreshRoomsAction(): Promise<RefreshRoomsResult> {
  try {
    const floors = await getRoomsByFloor();
    return { ok: true, floors };
  } catch (error) {
    console.error("[RoomsPage] Failed to refresh rooms", {
      operation: "getRoomsByFloor",
      error,
    });

    return { ok: false };
  }
}
