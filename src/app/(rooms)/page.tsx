import { Suspense } from "react";
import { connection } from "next/server";
import { z } from "zod";
import { FloorSection } from "@/components/rooms/floor-section";
import { AutoRefresh } from "@/components/rooms/auto-refresh";
import { getRoomsByFloor } from "@/domain/rooms/use-cases/get-rooms-by-floor";
import { isWithinOfficeHours } from "@/domain/bookings/bookings.rules";
import { fromOfficeLocal } from "@/lib/time";
import { env } from "@/lib/env";
import { TimeControl } from "@/components/rooms/time-control";

const atSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);

type RoomsPageProps = {
  searchParams: Promise<{ at?: string | string[] }>;
};

export default function RoomsPage({ searchParams }: RoomsPageProps) {
  return (
    <>
      <AutoRefresh intervalMs={60_000} />
      <h1 className="text-h1">Rooms</h1>
      <p className="mt-1 text-body-sm text-fg-secondary">
        Maadi office · book a room or a seat
      </p>

      <Suspense
        fallback={
          <p className="mt-8 text-body-sm text-fg-tertiary">Loading rooms…</p>
        }
      >
        <RoomList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function RoomList({ searchParams }: RoomsPageProps) {
  await connection();

  const params = await searchParams;
  const now = new Date();

  let at = now;

  const parsed = atSchema.safeParse(params.at);

  if (parsed.success) {
    try {
      const [date, time] = parsed.data.split("T");

      if (date && time) {
        const selectedAt = fromOfficeLocal(date, time, env.OFFICE_TIMEZONE);

        if (
          selectedAt > now &&
          isWithinOfficeHours(selectedAt, env.OFFICE_TIMEZONE)
        ) {
          at = selectedAt;
        }
      }
    } catch {
      // Invalid office date or time: fall back to Now.
    }
  }

  const floors = await getRoomsByFloor(at);

  return (
    <>
      <TimeControl
        initialAt={at.getTime() === now.getTime() ? null : at.toISOString()}
        timezone={env.OFFICE_TIMEZONE}
      />

      {floors.length === 0 ? (
        <p className="mt-8 text-body-sm text-fg-tertiary">
          No rooms yet. Run `npm run db:seed`.
        </p>
      ) : (
        <div className="mt-8 space-y-10">
          {floors.map((floor) => (
            <FloorSection
              key={floor.floorNumber}
              floor={floor}
              timezone={env.OFFICE_TIMEZONE}
            />
          ))}
        </div>
      )}
    </>
  );
}
