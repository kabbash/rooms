import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Seat, Room } from "@/domain/rooms/rooms.types";
import type { RoomRow, SeatRow } from "./types";

export const seatSelect = {
  id: true,
  roomId: true,
  number: true,
  isActive: true,
  seatEquipment: {
    orderBy: { equipment: { sortOrder: "asc" } },
    select: {
      equipment: {
        select: {
          name: true,
          iconKey: true,
        },
      },
    },
  },
} satisfies Prisma.SeatSelect;

export function toSeat(row: SeatRow): Seat {
  return {
    id: row.id,
    roomId: row.roomId,
    number: row.number,
    isActive: row.isActive,
    equipment: row.seatEquipment.map(({ equipment }) => ({
      name: equipment.name,
      iconKey: equipment.iconKey,
    })),
  };
}

export const roomSelect = {
  id: true,
  code: true,
  name: true,
  capacity: true,
  bookingType: true,
  isActive: true,
  floor: { select: { number: true } },
  roomEquipment: {
    orderBy: { equipment: { sortOrder: "asc" } },
    select: {
      equipment: {
        select: {
          name: true,
          iconKey: true,
        },
      },
    },
  },
  seats: {
    orderBy: { number: "asc" },
    select: seatSelect,
  },
} satisfies Prisma.RoomSelect;

export function toRoom(row: RoomRow): Room {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    capacity: row.capacity,
    bookingType: row.bookingType,
    floorNumber: row.floor.number,
    isActive: row.isActive,
    equipment: row.roomEquipment.map(({ equipment }) => ({
      name: equipment.name,
      iconKey: equipment.iconKey,
    })),
    seats: row.seats.map(toSeat),
  };
}
