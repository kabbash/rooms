import { z } from "zod";

export type BookingStatus = "CONFIRMED" | "CANCELLED";

export class SlotTakenError extends Error {
  constructor() {
    super("This slot is already booked.");
    this.name = "SlotTakenError";
  }
}

export type SeatHolderDto = {
  name: string;
  photoUrl?: string | null;
};

export type SeatAvailabilityDto =
  | {
      id: string;
      number: number;
      state: "free";
    }
  | {
      id: string;
      number: number;
      state: "taken";
      holder: SeatHolderDto;
    }
  | {
      id: string;
      number: number;
      state: "yours";
      holder?: SeatHolderDto;
    };

export type SeatWindowBookingDto = {
  holderName: string;
  holderPhotoUrl: string | null;
  startsAt: Date;
  endsAt: Date;
};

export type SeatWindowAvailabilityDto = {
  id: string;
  number: number;
  equipment: {
    name: string;
    iconKey: string;
  }[];
  status: "FREE" | "HELD" | "YOURS";
  booking?: SeatWindowBookingDto;
};

export type SeatAvailabilityState = SeatAvailabilityDto["state"];

export type SeatVisualState = SeatAvailabilityState | "selected";

export type Booking = {
  id: string;
  title: string | null;
  roomId: string;
  seatId: string | null;
  holderId: string;
  createdById: string;
  startsAt: Date;
  endsAt: Date;
  status: BookingStatus;
  createdAt: Date;
  updatedAt: Date;
  cancelledAt: Date | null;
};

export type BookingRowDto = {
  id: string;
  title: string | null;
  roomId: string;
  seatId: string | null;
  holderId: string;
  startsAt: string;
  endsAt: string;
  status: BookingStatus;
};

export const BookRoomInput = z
  .object({
    roomId: z.string().min(1),
    seatId: z.string().min(1).nullish(),
    holderId: z.string().min(1).optional(),
    title: z
      .string()
      .trim()
      .max(100)
      .transform((value) => (value.length === 0 ? null : value))
      .optional(),
    startsAt: z.date(),
    endsAt: z.date(),
  })
  .refine((data) => data.endsAt > data.startsAt, {
    message: "End time must be after start time",
    path: ["endsAt"],
  });

export type BookRoomInput = z.infer<typeof BookRoomInput>;

export type MyBookingDto = {
  id: string;
  title: string | null;
  startsAt: string;
  endsAt: string;
  room: {
    name: string | null;
    code: string;
    bookingType: "WHOLE_ROOM" | "SEAT_LEVEL" | "SINGLE_OCCUPANT";
    floor: {
      number: number;
      name: string;
    };
  };
  seat: {
    number: number;
  } | null;
};
