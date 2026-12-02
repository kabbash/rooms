import { z } from "zod";

export type BookingStatus = "CONFIRMED" | "CANCELLED";

export class SlotTakenError extends Error {
  constructor() {
    super("This slot is already booked.");
    this.name = "SlotTakenError";
  }
}

export type Booking = {
  id: string;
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
    seatId: z.string().min(1).optional(),
    holderId: z.string().min(1),
    startsAt: z.date(),
    endsAt: z.date(),
  })
  .refine((data) => data.endsAt > data.startsAt, {
    message: "End time must be after start time",
    path: ["endsAt"],
  });

export type BookRoomInput = z.infer<typeof BookRoomInput>;
