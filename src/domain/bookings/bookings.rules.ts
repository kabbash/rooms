import { toOfficeTime } from "../../lib/time";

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
