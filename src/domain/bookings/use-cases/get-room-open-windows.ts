import "server-only";
import {
  openManualIntervals,
  openWindows,
  type OpenWindow,
} from "@/domain/bookings/bookings.rules";
import { findConfirmedBookingsOverlapping } from "@/repositories/bookings/queries/find-confirmed-bookings-overlapping";
import { findRoomById } from "@/repositories/rooms/queries/find-room-by-id";
import { env } from "@/lib/env";
import { fromOfficeLocal, OFFICE_HOURS, officeDayRange } from "@/lib/time";

export type RoomOpenWindowsErrorCode =
  | "ROOM_NOT_FOUND"
  | "ROOM_NOT_WHOLE_ROOM"
  | "ROOM_INACTIVE";

export class RoomOpenWindowsError extends Error {
  constructor(
    public readonly code: RoomOpenWindowsErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "RoomOpenWindowsError";
  }
}

export type RoomOpenAvailability = {
  /** 30-minute windows used to build the one-hour Quick Picks. */
  windows: OpenWindow[];
  /** Server-verified free 15-minute segments used by the manual picker. */
  manualIntervals: OpenWindow[];
};

export async function getRoomOpenWindows(
  roomId: string,
  day: string,
): Promise<RoomOpenAvailability> {
  const timezone = env.OFFICE_TIMEZONE;
  const selectedOfficeDate = fromOfficeLocal(day, OFFICE_HOURS.start, timezone);
  const room = await findRoomById(roomId);

  if (!room) {
    throw new RoomOpenWindowsError("ROOM_NOT_FOUND", "Room not found.");
  }
  if (room.bookingType !== "WHOLE_ROOM") {
    throw new RoomOpenWindowsError(
      "ROOM_NOT_WHOLE_ROOM",
      "Only ordinary meeting rooms can use this booking panel.",
    );
  }
  if (!room.isActive) {
    throw new RoomOpenWindowsError(
      "ROOM_INACTIVE",
      "This room isn't available for booking.",
    );
  }

  const now = new Date();
  const potentialWindows = openWindows({
    bookings: [],
    day,
    now,
    tz: timezone,
    length: 30,
  });
  const potentialManualIntervals = openManualIntervals({
    bookings: [],
    day,
    now,
    tz: timezone,
  });

  if (potentialWindows.length === 0 && potentialManualIntervals.length === 0) {
    return { windows: [], manualIntervals: [] };
  }

  const officeDay = officeDayRange(selectedOfficeDate, timezone);
  const bookings = await findConfirmedBookingsOverlapping(
    roomId,
    officeDay.start,
    officeDay.end,
  );

  return {
    windows: openWindows({ bookings, day, now, tz: timezone, length: 30 }),
    manualIntervals: openManualIntervals({ bookings, day, now, tz: timezone }),
  };
}
