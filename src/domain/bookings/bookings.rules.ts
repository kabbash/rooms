import { toOfficeTime } from "../../lib/time";
import type { BookingStatus, SeatAvailabilityDto } from "./bookings.types";

export const OFFICE_HOURS = {
  start: "08:00",
  end: "20:00",
  stepMinutes: 15,
} as const;

export function isWithinOfficeHours(at: Date, tz: string): boolean {
  if (Number.isNaN(at.getTime())) {
    return false;
  }

  const officeTime = toOfficeTime(at, tz);
  const minutes = officeTime.getHours() * 60 + officeTime.getMinutes();

  const start =
    Number(OFFICE_HOURS.start.slice(0, 2)) * 60 +
    Number(OFFICE_HOURS.start.slice(3));

  const end =
    Number(OFFICE_HOURS.end.slice(0, 2)) * 60 +
    Number(OFFICE_HOURS.end.slice(3));

  return (
    minutes >= start &&
    minutes <= end &&
    minutes % OFFICE_HOURS.stepMinutes === 0 &&
    officeTime.getSeconds() === 0 &&
    officeTime.getMilliseconds() === 0
  );
}

export function getOfficeTimeSlots(): string[] {
  const toMinutes = (hhmm: string) =>
    Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

  const slots: string[] = [];
  const end = toMinutes(OFFICE_HOURS.end);

  for (
    let m = toMinutes(OFFICE_HOURS.start);
    m <= end;
    m += OFFICE_HOURS.stepMinutes
  ) {
    slots.push(
      `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`,
    );
  }

  return slots;
}

const OFFICE_START_MINUTES = 9 * 60;
const OFFICE_END_MINUTES = 18 * 60;
const TIME_GRID_MINUTES = 30;

export function isValidBookingTime(
  startsAt: Date,
  endsAt: Date,
  tz: string,
): boolean {
  if (
    Number.isNaN(startsAt.getTime()) ||
    Number.isNaN(endsAt.getTime()) ||
    endsAt <= startsAt
  ) {
    return false;
  }

  const officeStart = toOfficeTime(startsAt, tz);
  const officeEnd = toOfficeTime(endsAt, tz);

  const isSameOfficeDay =
    officeStart.getFullYear() === officeEnd.getFullYear() &&
    officeStart.getMonth() === officeEnd.getMonth() &&
    officeStart.getDate() === officeEnd.getDate();

  const startMinutes = officeStart.getHours() * 60 + officeStart.getMinutes();

  const endMinutes = officeEnd.getHours() * 60 + officeEnd.getMinutes();

  const isOnTimeGrid =
    startMinutes % TIME_GRID_MINUTES === 0 &&
    endMinutes % TIME_GRID_MINUTES === 0;

  const isWithinOfficeHours =
    startMinutes >= OFFICE_START_MINUTES && endMinutes <= OFFICE_END_MINUTES;

  return isSameOfficeDay && isOnTimeGrid && isWithinOfficeHours;
}

type RoomStatusInput = {
  id: string;
  bookingType: "WHOLE_ROOM" | "SEAT_LEVEL" | "SINGLE_OCCUPANT";
  seats: {
    id: string;
    number: number;
    isActive: boolean;
  }[];
};

type RoomBookingAt = {
  id: string;
  roomId: string;
  seatId: string | null;
  holderId: string;
  startsAt: Date;
  endsAt: Date;
  status: BookingStatus;
  holderName: string;
  holderPhotoUrl: string | null;
};

type RoomStatusResult = {
  status: "AVAILABLE" | "BOOKED" | "YOURS";
  freeUntil: Date | null;
  currentBookings: {
    holderName: string;
    holderPhotoUrl: string | null;
    startsAt: Date;
    endsAt: Date;
  }[];
  seats: {
    available: number;
    total: number;
  } | null;
  seatAvailability: SeatAvailabilityDto[] | null;
};

export function roomStatusAt(
  room: RoomStatusInput,
  bookings: RoomBookingAt[],
  at: Date,
  userId: string | null,
): RoomStatusResult {
  const roomBookings = bookings.filter(
    (booking) => booking.roomId === room.id && booking.status === "CONFIRMED",
  );

  const activeBookings = roomBookings.filter(
    (booking) => booking.startsAt <= at && booking.endsAt > at,
  );

  const currentBookings =
    room.bookingType === "SEAT_LEVEL"
      ? activeBookings.filter(
          (booking) =>
            booking.seatId !== null &&
            room.seats.some(
              (seat) => seat.id === booking.seatId && seat.isActive,
            ),
        )
      : activeBookings;

  const isYours = currentBookings.some(
    (booking) => booking.holderId === userId && userId !== null,
  );

  if (room.bookingType === "SEAT_LEVEL") {
    const activeSeats = room.seats.filter((seat) => seat.isActive);
    const seatAvailability: SeatAvailabilityDto[] = activeSeats.map((seat) => {
      const booking = currentBookings.find(
        (currentBooking) => currentBooking.seatId === seat.id,
      );

      if (!booking) {
        return { id: seat.id, number: seat.number, state: "free" };
      }

      const holder = {
        name: booking.holderName,
        photoUrl: booking.holderPhotoUrl,
      };

      return booking.holderId === userId && userId !== null
        ? { id: seat.id, number: seat.number, state: "yours", holder }
        : { id: seat.id, number: seat.number, state: "taken", holder };
    });
    const total = seatAvailability.length;
    const available = seatAvailability.filter(
      (seat) => seat.state === "free",
    ).length;

    return {
      status: isYours ? "YOURS" : available > 0 ? "AVAILABLE" : "BOOKED",
      freeUntil: null,
      currentBookings: currentBookings.map((booking) => ({
        holderName: booking.holderName,
        holderPhotoUrl: booking.holderPhotoUrl,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
      })),
      seats: { available, total },
      seatAvailability,
    };
  }
  const nextBooking = roomBookings
    .filter((booking) => booking.startsAt > at)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())[0];

  const currentBooking = currentBookings[0];

  return {
    status: currentBooking ? (isYours ? "YOURS" : "BOOKED") : "AVAILABLE",
    freeUntil: currentBooking ? null : (nextBooking?.startsAt ?? null),
    currentBookings: currentBookings.map((booking) => ({
      holderName: booking.holderName,
      holderPhotoUrl: booking.holderPhotoUrl,
      startsAt: booking.startsAt,
      endsAt: booking.endsAt,
    })),
    seats: null,
    seatAvailability: null,
  };
}
