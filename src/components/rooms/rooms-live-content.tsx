"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { getRoomOpenWindowsAction } from "@/domain/bookings/actions/get-room-open-windows-action";
import type { FloorDto, RoomCardDto } from "@/domain/rooms/rooms.types";
import { Button } from "@/components/ui/button";
import { refreshRoomsAction } from "@/domain/rooms/actions/refresh-rooms-action";
import { BookingPanel } from "@/components/bookings/booking-panel";
import { getBookRoomId, updateBookRoomParam } from "./booking-panel-url";
import { AutoRefresh } from "./auto-refresh";
import { FloorSection } from "./floor-section";

type RoomsLiveContentProps = {
  initialFloors: FloorDto[];
  timezone: string;
  holderName: string | null;
  initialAt: string | null;
  initialBookRoomId: string | null;
};

type SelectedRoom = {
  id: string;
  floorNumber: number;
  snapshot: RoomCardDto;
};

export function RoomsLiveContent({
  initialFloors,
  timezone,
  holderName,
  initialAt,
  initialBookRoomId,
}: RoomsLiveContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [floors, setFloors] = useState(initialFloors);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [bookTrigger, setBookTrigger] = useState<HTMLElement | null>(null);
  const isRefreshing = useRef(false);
  const floorsRef = useRef(initialFloors);
  const bookRoomIdRef = useRef(initialBookRoomId);
  const [selectedRoomSnapshot, setSelectedRoomSnapshot] = useState<SelectedRoom | null>(
    initialBookRoomId
      ? initialFloors.reduce<SelectedRoom | null>((found, floor) => {
          const room = floor.rooms.find((candidate) => candidate.id === initialBookRoomId);
          return found ?? (room ? { id: room.id, floorNumber: floor.floorNumber, snapshot: room } : null);
        }, null)
      : null,
  );
  const bookRoomFromUrl = getBookRoomId(searchParams.toString());
  useEffect(() => {
    floorsRef.current = floors;
  }, [floors]);
  useEffect(() => {
    bookRoomIdRef.current = bookRoomFromUrl;
  }, [bookRoomFromUrl]);

  const latestRoomSelection = bookRoomFromUrl
    ? floors.reduce<SelectedRoom | null>((found, floor) => {
        const room = floor.rooms.find((candidate) => candidate.id === bookRoomFromUrl);
        return found ?? (room ? { id: room.id, floorNumber: floor.floorNumber, snapshot: room } : null);
      }, null)
    : null;
  const currentSelection =
    latestRoomSelection ??
    (selectedRoomSnapshot?.id === bookRoomFromUrl
      ? selectedRoomSnapshot
      : null);

  const updateBookParam = useCallback(
    (roomId: string | null, method: "push" | "replace") => {
      const query = updateBookRoomParam(searchParams.toString(), roomId);
      const url = query ? `${pathname}?${query}` : pathname;
      router[method](url, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const openRoom = useCallback(
    (room: RoomCardDto, floorNumber: number) => {
      setSelectedRoomSnapshot({ id: room.id, floorNumber, snapshot: room });
      setBookTrigger(document.activeElement instanceof HTMLElement ? document.activeElement : null);
      if (bookRoomFromUrl !== room.id) updateBookParam(room.id, "push");
    },
    [bookRoomFromUrl, updateBookParam],
  );

  const closePanel = useCallback(
    (open: boolean) => {
      if (open) {
        if (currentSelection && bookRoomFromUrl !== currentSelection.id) {
          updateBookParam(currentSelection.id, "push");
        }
        return;
      }
      setSelectedRoomSnapshot(null);
      if (bookRoomFromUrl) updateBookParam(null, "replace");
    },
    [bookRoomFromUrl, currentSelection, updateBookParam],
  );

  const refresh = useCallback(async () => {
    if (isRefreshing.current) return;

    isRefreshing.current = true;

    try {
      const result = await refreshRoomsAction();

      if (!result.ok) {
        setRefreshFailed(true);
        return;
      }

      const selectedId = bookRoomIdRef.current;
      if (selectedId) {
        const previousSelection = floorsRef.current.reduce<SelectedRoom | null>(
          (found, floor) => {
            const room = floor.rooms.find((candidate) => candidate.id === selectedId);
            return found ?? (room ? { id: room.id, floorNumber: floor.floorNumber, snapshot: room } : null);
          },
          null,
        );
        const refreshedSelection = result.floors.reduce<SelectedRoom | null>(
          (found, floor) => {
            const room = floor.rooms.find((candidate) => candidate.id === selectedId);
            return found ?? (room ? { id: room.id, floorNumber: floor.floorNumber, snapshot: room } : null);
          },
          null,
        );
        setSelectedRoomSnapshot((current) =>
          refreshedSelection ?? previousSelection ?? (current?.id === selectedId ? current : null),
        );
      }
      floorsRef.current = result.floors;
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
        {bookRoomFromUrl && !currentSelection && (
          <div role="alert" className="mt-4 flex items-center gap-3 text-body-sm text-fg-danger">
            <p>This room is no longer available.</p>
            <Button type="button" size="sm" variant="secondary" onClick={() => closePanel(false)}>
              Close
            </Button>
          </div>
        )}
        {currentSelection && (
          <BookingPanel
            key={currentSelection.id}
            open
            onOpenChange={closePanel}
            room={currentSelection.snapshot}
            floorNumber={currentSelection.floorNumber}
            holderName={holderName}
            initialAt={initialAt}
            loadWindows={getRoomOpenWindowsAction}
            returnFocusTarget={bookTrigger}
            roomUnavailableMessage="This room is no longer listed as active. Your selections are preserved."
          />
        )}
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
            onBookRoom={openRoom}
          />
        ))}
      </div>
      {currentSelection && (
        <BookingPanel
          key={currentSelection.id}
          open
          onOpenChange={closePanel}
          room={currentSelection.snapshot}
          floorNumber={currentSelection.floorNumber}
          holderName={holderName}
          initialAt={initialAt}
          loadWindows={getRoomOpenWindowsAction}
          returnFocusTarget={bookTrigger}
          roomUnavailableMessage={
            !latestRoomSelection
              ? "This room is no longer listed as active. Your selections are preserved."
              : currentSelection.snapshot.status === "AVAILABLE"
                ? undefined
                : "This room's current status changed. Review availability before continuing."
          }
        />
      )}
      {bookRoomFromUrl && !currentSelection && (
        <div role="alert" className="mt-4 flex items-center gap-3 text-body-sm text-fg-danger">
          <p>This room is no longer available.</p>
          <Button type="button" size="sm" variant="secondary" onClick={() => closePanel(false)}>
            Close
          </Button>
        </div>
      )}
    </>
  );
}
