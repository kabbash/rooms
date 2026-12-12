import "server-only";
import { findActiveRooms } from "@/repositories/rooms/queries/find-active-rooms";
import { findBookingsInRange } from "@/repositories/bookings/queries/find-bookings-in-range";
import { getSessionUser } from "@/repositories/auth/session";
import { env } from "@/lib/env";
import { officeDayRange } from "@/lib/time";
import { roomStatusAt } from "@/domain/bookings/bookings.rules";
import {
  capacityLabel,
  groupByFloor,
  roomDisplayName,
} from "@/domain/rooms/rooms.rules";
import type { FloorDto, Room, RoomCardDto } from "@/domain/rooms/rooms.types";

function toRoomCardDto(
  room: Room,
  bookings: Awaited<ReturnType<typeof findBookingsInRange>>,
  at: Date,
  userId: string | null,
): RoomCardDto {
  const availability = roomStatusAt(
    room,
    bookings.map((booking) => ({
      id: booking.id,
      roomId: booking.roomId,
      seatId: booking.seatId,
      holderId: booking.holderId,
      startsAt: booking.startsAt,
      endsAt: booking.endsAt,
      status: booking.status,
      holderName: booking.holder.name,
      holderPhotoUrl: booking.holder.photoUrl,
    })),
    at,
    userId,
  );

  return {
    id: room.id,
    code: room.code,
    displayName: roomDisplayName(room),
    capacityLabel: capacityLabel(room),
    bookingType: room.bookingType,
    equipment: room.equipment,
    status: availability.status,
    freeUntil:
      room.bookingType === "SEAT_LEVEL" ? null : availability.freeUntil,
    currentBooking: availability.currentBookings,
    seats: availability.seats,
    seatAvailability: availability.seatAvailability ?? [],
  };
}

export async function getRoomsByFloor(
  at: Date = new Date(),
): Promise<FloorDto[]> {
  const [rooms, user] = await Promise.all([
    findActiveRooms(),
    getSessionUser(),
  ]);

  const officeDay = officeDayRange(at, env.OFFICE_TIMEZONE);
  const bookings = await findBookingsInRange(at, officeDay.end);

  return groupByFloor(rooms).map((floor) => ({
    floorNumber: floor.floorNumber,
    rooms: floor.rooms.map((room) =>
      toRoomCardDto(room, bookings, at, user?.id ?? null),
    ),
  }));
}
