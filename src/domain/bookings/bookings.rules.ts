import {
  OFFICE_HOURS,
  formatOfficeRange,
  formatOfficeTime,
  fromOfficeLocal,
  getOfficeLocalDateTime,
  toOfficeTime,
} from "../../lib/time";
import type { CurrentUser } from "../auth/auth.types";
import { canBookOnBehalf } from "../auth/auth.rules";
import type { Room } from "../rooms/rooms.types";
import type {
  Booking,
  BookingStatus,
  BookRoomInput,
  SeatAvailabilityDto,
} from "./bookings.types";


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

export function overlaps(
  a: { startsAt: Date; endsAt: Date },
  b: { startsAt: Date; endsAt: Date },
): boolean {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

export function nextBookableSlot(now: Date, tz: string): Date {
  const officeNow = toOfficeTime(now, tz);
  const local = getOfficeLocalDateTime(now, tz);

  const currentMinutes =
    officeNow.getHours() * 60 +
    officeNow.getMinutes() +
    (officeNow.getSeconds() > 0 || officeNow.getMilliseconds() > 0 ? 1 : 0);

  const nextMinutes = Math.ceil(currentMinutes / 15) * 15;
  const dayOffset = Math.floor(nextMinutes / (24 * 60));
  const minutesInDay = nextMinutes % (24 * 60);

  const [year, month, day] = local.date.split("-").map(Number);
  const nextDay = new Date(Date.UTC(year!, month! - 1, day! + dayOffset));
  const nextDate = [
    nextDay.getUTCFullYear(),
    String(nextDay.getUTCMonth() + 1).padStart(2, "0"),
    String(nextDay.getUTCDate()).padStart(2, "0"),
  ].join("-");

  const time = `${String(Math.floor(minutesInDay / 60)).padStart(2, "0")}:${String(minutesInDay % 60).padStart(2, "0")}`;

  return fromOfficeLocal(nextDate, time, tz);
}

export type OpenWindow = {
  startsAt: Date;
  endsAt: Date;
};

type OpenWindowsInput = {
  bookings: Booking[];
  day: string;
  now: Date;
  tz: string;
  length: 30;
};

const OPEN_WINDOW_CADENCE_MINUTES = 30;
const TIME_GRID_MINUTES = 15;

/** Returns unbooked 30-minute windows on the office-aligned schedule. */
export function openWindows({
  bookings,
  day,
  now,
  tz,
  length,
}: OpenWindowsInput): OpenWindow[] {
  const today = getOfficeLocalDateTime(now, tz).date;
  if (day < today) return [];

  const isToday = day === today;
  const earliestStart = isToday ? nextBookableSlot(now, tz) : null;
  const toMinutes = (value: string) =>
    Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
  const startOfDayMinutes = toMinutes(OFFICE_HOURS.start);
  const endOfDayMinutes = toMinutes(OFFICE_HOURS.end);
  const windows: OpenWindow[] = [];

  for (
    let startMinutes = startOfDayMinutes;
    startMinutes + length <= endOfDayMinutes;
    startMinutes += OPEN_WINDOW_CADENCE_MINUTES
  ) {
    const startTime = `${String(Math.floor(startMinutes / 60)).padStart(2, "0")}:${String(startMinutes % 60).padStart(2, "0")}`;
    const endMinutes = startMinutes + length;
    const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
    const window = {
      startsAt: fromOfficeLocal(day, startTime, tz),
      endsAt: fromOfficeLocal(day, endTime, tz),
    };

    if (earliestStart && window.startsAt < earliestStart) continue;

    const isBooked = bookings.some(
      (booking) =>
        booking.status === "CONFIRMED" && overlaps(window, booking),
    );

    if (!isBooked) windows.push(window);
  }

  return windows;
}

/** Returns free 15-minute intervals for the manual room-time picker. */
export function openManualIntervals({
  bookings,
  day,
  now,
  tz,
}: Omit<OpenWindowsInput, "length">): OpenWindow[] {
  const today = getOfficeLocalDateTime(now, tz).date;
  if (day < today) return [];

  const earliestStart = day === today ? nextBookableSlot(now, tz) : null;
  const toMinutes = (value: string) =>
    Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
  const startOfDayMinutes = toMinutes(OFFICE_HOURS.start);
  const endOfDayMinutes = toMinutes(OFFICE_HOURS.end);
  const intervals: OpenWindow[] = [];

  for (
    let startMinutes = startOfDayMinutes;
    startMinutes + TIME_GRID_MINUTES <= endOfDayMinutes;
    startMinutes += TIME_GRID_MINUTES
  ) {
    const startTime = `${String(Math.floor(startMinutes / 60)).padStart(2, "0")}:${String(startMinutes % 60).padStart(2, "0")}`;
    const endMinutes = startMinutes + TIME_GRID_MINUTES;
    const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
    const interval = {
      startsAt: fromOfficeLocal(day, startTime, tz),
      endsAt: fromOfficeLocal(day, endTime, tz),
    };

    if (earliestStart && interval.startsAt < earliestStart) continue;

    const isBooked = bookings.some(
      (booking) =>
        booking.status === "CONFIRMED" && overlaps(interval, booking),
    );
    if (!isBooked) intervals.push(interval);
  }

  return intervals;
}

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

  const hasZeroSeconds =
    officeStart.getSeconds() === 0 &&
    officeStart.getMilliseconds() === 0 &&
    officeEnd.getSeconds() === 0 &&
    officeEnd.getMilliseconds() === 0;

  const isSameOfficeDay =
    officeStart.getFullYear() === officeEnd.getFullYear() &&
    officeStart.getMonth() === officeEnd.getMonth() &&
    officeStart.getDate() === officeEnd.getDate();

  const startMinutes = officeStart.getHours() * 60 + officeStart.getMinutes();
  const endMinutes = officeEnd.getHours() * 60 + officeEnd.getMinutes();

  const isOnTimeGrid =
    startMinutes % TIME_GRID_MINUTES === 0 &&
    endMinutes % TIME_GRID_MINUTES === 0;

  const [startHour, startMinute] = OFFICE_HOURS.start.split(":").map(Number);
  const [endHour, endMinute] = OFFICE_HOURS.end.split(":").map(Number);

  const officeStartMinutes = startHour! * 60 + startMinute!;
  const officeEndMinutes = endHour! * 60 + endMinute!;

  const isWithinOfficeHours =
    startMinutes >= officeStartMinutes && endMinutes <= officeEndMinutes;

  return (
    isSameOfficeDay && isOnTimeGrid && hasZeroSeconds && isWithinOfficeHours
  );
}

export type CanBookResult = { ok: true } | { ok: false; reason: string };

type CanBookInput = {
  request: BookRoomInput;
  room: Room;
  existing: Booking[];
  user: CurrentUser;
  now: Date;
  tz: string;
};

export function canBook({
  request,
  room,
  existing,
  user,
  now,
  tz,
}: CanBookInput): CanBookResult {
  if (
    !Number.isFinite(request.startsAt.getTime()) ||
    !Number.isFinite(request.endsAt.getTime()) ||
    request.endsAt <= request.startsAt
  ) {
    return {
      ok: false,
      reason: "The end time must be after the start time.",
    };
  }

  if (!isValidBookingTime(request.startsAt, request.endsAt, tz)) {
    return {
      ok: false,
      reason: "Bookings must be between 08:00 and 20:00.",
    };
  }

  const earliestStart = nextBookableSlot(now, tz);

  if (request.startsAt < earliestStart) {
    return {
      ok: false,
      reason: `Pick a start time from ${formatOfficeTime(earliestStart, tz)} onward.`,
    };
  }

  if (!room.isActive) {
    return {
      ok: false,
      reason: "This room isn't available for booking.",
    };
  }

  if (room.bookingType === "SEAT_LEVEL") {
    const selectedSeat = room.seats.find(
      (seat) => seat.id === request.seatId && seat.isActive,
    );

    if (!selectedSeat) {
      return {
        ok: false,
        reason: "Pick a seat in the Silent Room.",
      };
    }
  } else if (request.seatId != null) {
    return {
      ok: false,
      reason: "Pick a seat in the Silent Room.",
    };
  }

  if (request.holderId !== user.id && !canBookOnBehalf(user).ok) {
    return {
      ok: false,
      reason: "You can only book for yourself.",
    };
  }

  const conflict = existing.find((booking) => {
    if (
      booking.roomId !== room.id ||
      booking.status !== "CONFIRMED" ||
      !overlaps(request, booking)
    ) {
      return false;
    }

    if (room.bookingType === "SEAT_LEVEL") {
      return booking.seatId === null || booking.seatId === request.seatId;
    }

    return true;
  });

  if (conflict) {
    return {
      ok: false,
      reason: `This room is already booked from ${formatOfficeRange(
        conflict.startsAt,
        conflict.endsAt,
        tz,
      )}.`,
    };
  }

  return { ok: true };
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
