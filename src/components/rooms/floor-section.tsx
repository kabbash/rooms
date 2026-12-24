import type { FloorDto, RoomCardDto } from "@/domain/rooms/rooms.types";
import {
  formatDuration,
  formatOfficeDate,
  formatOfficeRange,
  formatOfficeTime,
} from "@/lib/time";
import { RoomCard } from "./room-card";
import { SilentRoomCard } from "./silent-room-card";

const cardStateByRoomStatus = {
  AVAILABLE: "available",
  BOOKED: "booked",
  YOURS: "yours",
} satisfies Record<RoomCardDto["status"], "available" | "booked" | "yours">;

type FloorSectionProps = {
  floor: FloorDto;
  timezone: string;
  onBookRoom?: (room: RoomCardDto, floorNumber: number) => void;
};

export function FloorSection({ floor, timezone, onBookRoom }: FloorSectionProps) {
  return (
    <section>
      <h2 className="text-h2">Floor {floor.floorNumber}</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {floor.rooms.map((room) => {
          if (room.bookingType === "SEAT_LEVEL") {
            return (
              <SilentRoomCard
                key={room.id}
                room={room}
                seats={room.seatAvailability}
              />
            );
          }

          const currentBooking = room.currentBooking?.[0];
          const state = cardStateByRoomStatus[room.status];
          const freeUntil = room.freeUntil
            ? formatOfficeTime(room.freeUntil, timezone)
            : undefined;
          const booking = currentBooking
            ? {
                holder:
                  room.status === "YOURS" ? "You" : currentBooking.holderName,
                avatarName: currentBooking.holderName,
                photoUrl: currentBooking.holderPhotoUrl ?? undefined,
                date: formatOfficeDate(currentBooking.startsAt, timezone),
                timeRange: formatOfficeRange(
                  currentBooking.startsAt,
                  currentBooking.endsAt,
                  timezone,
                ),
                duration: formatDuration(
                  currentBooking.startsAt,
                  currentBooking.endsAt,
                ),
                until: formatOfficeTime(currentBooking.endsAt, timezone),
              }
            : undefined;
          const nextFreeAt =
            room.status === "BOOKED" && currentBooking
              ? formatOfficeTime(currentBooking.endsAt, timezone)
              : undefined;

          return (
            <RoomCard
              key={room.id}
              room={room}
              floor={floor.floorNumber}
              state={state}
              freeUntil={freeUntil}
              booking={booking}
              nextFreeAt={nextFreeAt}
              onBook={
                room.bookingType === "WHOLE_ROOM"
                  ? () => onBookRoom?.(room, floor.floorNumber)
                  : undefined
              }
            />
          );
        })}
      </div>
    </section>
  );
}
