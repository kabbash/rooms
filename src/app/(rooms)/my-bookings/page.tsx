import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingRow } from "@/components/bookings/booking-row";
import { getMyBookings } from "@/domain/bookings/use-cases/get-my-bookings";
import { groupMyBookingsByOffice } from "@/domain/bookings/bookings.grouping";
import { env } from "@/lib/env";
import { formatOfficeDate, formatOfficeTime } from "@/lib/time";

export const metadata: Metadata = { title: "My bookings" };

async function MyBookingsContent() {
  const bookings = await getMyBookings();
  const bookingCount = bookings.length;

  const groups = groupMyBookingsByOffice(
    bookings,
    new Date(),
    env.OFFICE_TIMEZONE,
  );

  return (
    <>
      <div className="mt-6">
        <div
          role="tab"
          aria-selected="true"
          className="inline-flex items-center rounded-sm bg-surface px-4 py-2 text-label-md text-fg shadow-[0_1px_3px_0_rgba(18,23,38,0.06)]"
        >
          Upcoming ({bookingCount})
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="mt-6">
          <p className="text-body-sm text-fg-secondary">No upcoming bookings</p>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-6">
          {groups.map((group) => (
            <section key={group.date}>
              <h2 className="mb-3 text-overline text-fg-tertiary">
                {group.label}
              </h2>

              <div className="flex flex-col gap-3">
                {group.bookings.map((booking) => (
                  <BookingRow
                    key={booking.id}
                    room={booking.room.name ?? booking.room.code}
                    location={`${booking.room.code}. Floor ${booking.room.floor.number}`}
                    date={formatOfficeDate(
                      new Date(booking.startsAt),
                      env.OFFICE_TIMEZONE,
                    )}
                    time={`${formatOfficeTime(
                      new Date(booking.startsAt),
                      env.OFFICE_TIMEZONE,
                    )} – ${formatOfficeTime(
                      new Date(booking.endsAt),
                      env.OFFICE_TIMEZONE,
                    )}`}
                    icon={booking.seat ? "seat" : "room"}
                    state="upcoming"
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

export default function MyBookingsPage() {
  return (
    <>
      <h1 className="text-h1">My bookings</h1>

      <Suspense
        fallback={
          <p className="mt-2 text-body-sm text-fg-tertiary">
            Loading bookings...
          </p>
        }
      >
        <MyBookingsContent />
      </Suspense>
    </>
  );
}
