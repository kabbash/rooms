import { z } from "zod";
import type { SeatAvailabilityDto } from "@/domain/bookings/bookings.types";

/**
 * TYPES — the vocabulary of the rooms domain.
 *
 * - Entities: what repositories return. Our own types, never Prisma's.
 * - DTOs: what use cases hand to pages and components. Plain, serializable,
 *   only the fields the UI needs, safe to send to the browser.
 * - Input schemas: Zod schemas that Server Actions validate form data against.
 */

export type BookingType = "WHOLE_ROOM" | "SEAT_LEVEL" | "SINGLE_OCCUPANT";

export type EquipmentInfo = {
  name: string;
  iconKey: string;
};

// ─── Entity ──────────────────────────────────────────────────────────────────

export type Room = {
  id: string;
  code: string; // "Maadi Office-2-1"
  name: string | null; // "Cairo"
  capacity: number;
  bookingType: BookingType;
  floorNumber: number;
  isActive: boolean;
  equipment: EquipmentInfo[];
  seats: Seat[];
};

export type Seat = {
  id: string;
  roomId: string;
  number: number;
  isActive: boolean;
  equipment: EquipmentInfo[];
};

// ─── DTOs ────────────────────────────────────────────────────────────────────

export type RoomCardDto = {
  id: string;
  code: string;
  displayName: string;
  capacityLabel: string;
  bookingType: BookingType;
  equipment: EquipmentInfo[];
  status: "AVAILABLE" | "BOOKED" | "YOURS";
  freeUntil: Date | null;
  currentBooking: {
    holderName: string;
    holderPhotoUrl: string | null;
    startsAt: Date;
    endsAt: Date;
  }[];
  seats: {
    available: number;
    total: number;
  } | null;
  seatAvailability: SeatAvailabilityDto[];
};

export type SeatDto = {
  id: string;
  number: number;
  isActive: boolean;
  equipment: EquipmentInfo[];
};

export type FloorDto = {
  floorNumber: number;
  rooms: RoomCardDto[];
};

// ─── Inputs ──────────────────────────────────────────────────────────────────

export const DeactivateRoomInput = z.object({
  roomId: z.string().min(1),
});
export type DeactivateRoomInput = z.infer<typeof DeactivateRoomInput>;
