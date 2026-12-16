"use client";

import { useCallback, useRef, useState } from "react";
import type { FloorDto } from "@/domain/rooms/rooms.types";
import { refreshRoomsAction } from "@/domain/rooms/actions/refresh-rooms-action";
import { AutoRefresh } from "./auto-refresh";
import { FloorSection } from "./floor-section";

type RoomsLiveContentProps = {
  initialFloors: FloorDto[];
  timezone: string;
};

export function RoomsLiveContent({
  initialFloors,
  timezone,
}: RoomsLiveContentProps) {
  const [floors, setFloors] = useState(initialFloors);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const isRefreshing = useRef(false);

  const refresh = useCallback(async () => {
    if (isRefreshing.current) return;

    isRefreshing.current = true;

    try {
      const result = await refreshRoomsAction();

      if (!result.ok) {
        setRefreshFailed(true);
        return;
      }

      setFloors(result.floors);
      setRefreshFailed(false);
    } catch {
      setRefreshFailed(true);
    } finally {
      isRefreshing.current = false;
    }
  }, []);

  if (floors.length === 0) {
    return (
      <>
        <AutoRefresh intervalMs={60_000} onRefresh={refresh} />
        {refreshFailed && (
          <p aria-live="polite" className="mt-4 text-body-sm text-fg-secondary">
            Couldn&apos;t update. Retrying…
          </p>
        )}
        <div className="mt-8">
          <p className="text-body-md font-medium text-fg">
            No rooms to book yet
          </p>
          <p className="mt-1 text-body-sm text-fg-secondary">
            Rooms will appear here once they&apos;re set up.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <AutoRefresh intervalMs={60_000} onRefresh={refresh} />
      {refreshFailed && (
        <p aria-live="polite" className="mt-4 text-body-sm text-fg-secondary">
          Couldn&apos;t update. Retrying…
        </p>
      )}
      <div className="mt-8 space-y-10">
        {floors.map((floor) => (
          <FloorSection
            key={floor.floorNumber}
            floor={floor}
            timezone={timezone}
          />
        ))}
      </div>
    </>
  );
}
