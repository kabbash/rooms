import { Suspense } from "react";
import { connection } from "next/server";
import { z } from "zod";
import { RoomsLiveContent } from "@/components/rooms/rooms-live-content";
import { RoomGridSkeleton } from "@/components/rooms/room-grid-skeleton";
import { getRoomsByFloor } from "@/domain/rooms/use-cases/get-rooms-by-floor";
import { isWithinOfficeHours } from "@/domain/bookings/bookings.rules";
import { fromOfficeLocal } from "@/lib/time";
import { env } from "@/lib/env";
import { TimeControl } from "@/components/rooms/time-control";
import { getCurrentUser } from "@/domain/auth/use-cases/get-current-user";

const atSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);

type RoomsPageProps = {
  searchParams: Promise<{ at?: string | string[]; book?: string | string[] }>;
};

export default function RoomsPage({ searchParams }: RoomsPageProps) {
  return (
    <>
      <h1 className="text-h1">Rooms</h1>
      <p className="mt-1 text-body-sm text-fg-secondary">
        Maadi office · book a room or a seat
      </p>

      <Suspense fallback={<RoomGridSkeleton />}>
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

  const [floors, user] = await Promise.all([getRoomsByFloor(at), getCurrentUser()]);
  const initialAt = at.getTime() === now.getTime() ? null : at.toISOString();

  return (
    <>
      <TimeControl
        initialAt={initialAt}
        timezone={env.OFFICE_TIMEZONE}
      />
      <RoomsLiveContent
        initialFloors={floors}
        timezone={env.OFFICE_TIMEZONE}
        holderName={user?.name ?? null}
        initialAt={initialAt}
        initialBookRoomId={
          typeof params.book === "string" && params.book.trim()
            ? params.book.trim()
            : null
        }
      />
    </>
  );
}
