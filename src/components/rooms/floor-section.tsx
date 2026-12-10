import type { FloorDto, RoomCardDto } from "@/domain/rooms/rooms.types";
import { formatOfficeTime } from "@/lib/time";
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
};

export function FloorSection({ floor, timezone }: FloorSectionProps) {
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
                holder: currentBooking.holderName,
                avatarName: currentBooking.holderName,
                start: formatOfficeTime(currentBooking.startsAt, timezone),
                end: formatOfficeTime(currentBooking.endsAt, timezone),
              }
            : undefined;
          const statusMessage =
            room.status !== "AVAILABLE" && currentBooking
              ? `${room.status === "YOURS" ? "Yours" : "Booked"} until ${formatOfficeTime(currentBooking.endsAt, timezone)}`
              : undefined;

          return (
            <RoomCard
              key={room.id}
              room={room}
              floor={floor.floorNumber}
              state={state}
              freeUntil={freeUntil}
              booking={booking}
              statusMessage={statusMessage}
            />
          );
        })}
      </div>
    </section>
  );
}
