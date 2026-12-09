"use client";

import { useState } from "react";
import {
  SeatBookingModal,
  type SeatBookingValues,
} from "@/components/bookings/seat-booking-modal";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import type {
  SeatAvailabilityDto,
  SeatHolderDto,
} from "@/domain/bookings/bookings.types";
import type { RoomCardDto } from "@/domain/rooms/rooms.types";
import { cn } from "@/lib/cn";

export type SilentRoomCardProps = {
  room: RoomCardDto;
  seats: SeatAvailabilityDto[];
  timeLabel?: string;
  onPickSeat?: () => void;
  onConfirm?: (values: SeatBookingValues) => void;
};

const MAX_VISIBLE_OCCUPANTS = 3;

function getRoomOccupants(seats: SeatAvailabilityDto[]): SeatHolderDto[] {
  const seen = new Set<string>();

  return seats
    .slice()
    .sort((a, b) => a.number - b.number)
    .flatMap((seat) => {
      const holder =
        seat.state === "taken"
          ? seat.holder
          : seat.state === "yours"
            ? seat.holder
            : undefined;
      if (!holder) return [];

      const key = holder.name.trim().toLocaleLowerCase();
      if (seen.has(key)) return [];
      seen.add(key);
      return [holder];
    });
}

export function SilentRoomCard({
  room,
  seats,
  timeLabel = "now",
  onPickSeat,
  onConfirm,
}: SilentRoomCardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const orderedSeats = seats.slice().sort((a, b) => a.number - b.number);
  const freeSeats = orderedSeats.filter((seat) => seat.state === "free");
  const freeCount = freeSeats.length;
  const status =
    orderedSeats.length === 0
      ? undefined
      : freeCount === 0
        ? "booked"
        : freeCount === orderedSeats.length
          ? "available"
          : "fewSeats";
  const occupants = getRoomOccupants(orderedSeats);
  const visibleOccupants = occupants.slice(0, MAX_VISIBLE_OCCUPANTS);
  const overflowCount = Math.max(occupants.length - MAX_VISIBLE_OCCUPANTS, 0);
  const occupiedCount = orderedSeats.length - freeCount;

  function handlePickSeat() {
    setIsModalOpen(true);
    onPickSeat?.();
  }

  return (
    <>
      <article className="flex w-full max-w-[340px] flex-col items-start gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] p-[var(--spacing-lg)] shadow-[0_1px_3px_0_rgba(18,23,38,0.06)]">
        <header className="flex items-center justify-between gap-3 self-stretch">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-md bg-brand-subtle text-fg-brand">
              <Icon name="armchair" size={20} />
            </div>
            <div className="flex min-w-0 flex-[1_0_0] flex-col items-start gap-[2px]">
              <h3 className="break-words text-h3">{room.displayName}</h3>
              <p className="break-words font-sans text-label-sm font-medium text-fg-tertiary">
                {room.code} · {room.capacityLabel}
              </p>
            </div>
          </div>

          {status && (
            <div className="shrink-0">
              <StatusBadge status={status} />
            </div>
          )}
        </header>

        <section
          aria-label="Silent Room availability"
          className="flex w-full flex-col gap-2"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <p className="font-sans text-label-md font-medium text-fg">
              {freeCount} of {orderedSeats.length} seats free
            </p>
            <span className="font-sans text-label-sm font-medium text-fg-tertiary">
              {timeLabel}
            </span>
          </div>

          <div
            role="img"
            aria-label={`Seat availability: ${freeCount} free, ${occupiedCount} occupied`}
            className="flex w-full gap-1"
          >
            {[
              ...orderedSeats.filter((seat) => seat.state !== "free"),
              ...freeSeats,
            ].map((seat) => (
              <span
                key={seat.id}
                aria-hidden="true"
                className={cn(
                  "h-2 flex-[1_0_0] rounded-[4px]",
                  seat.state === "free" ? "bg-brand" : "bg-line-strong",
                )}
              />
            ))}
          </div>
        </section>

        {visibleOccupants.length > 0 && (
          <div
            aria-label={`${occupants.length} people here`}
            className="flex items-start gap-1"
          >
            {visibleOccupants.map((person) => (
              <Avatar
                key={`${person.name}-${person.photoUrl ?? ""}`}
                name={person.name}
                src={person.photoUrl ?? undefined}
                size={32}
                className="border-2 border-surface bg-brand-subtle"
              />
            ))}
            {overflowCount > 0 && (
              <span className="ml-1 self-center whitespace-nowrap font-sans text-label-sm font-medium text-fg-secondary">
                +{overflowCount} here
              </span>
            )}
          </div>
        )}

        <div aria-hidden="true" className="h-px self-stretch bg-muted" />

        <footer className="flex w-full items-center justify-between gap-3">
          <div className="flex items-center gap-1 text-label-sm font-medium text-fg-secondary">
            <span className="flex size-4 shrink-0 items-center justify-center">
              <Icon name="clock" size={16} strokeWidth={3} />
            </span>
            <span>Book by seat</span>
          </div>

          <Button
            size="sm"
            variant="primary"
            onClick={handlePickSeat}
            aria-label={`Pick a seat in ${room.displayName}`}
            className="px-3 py-2 shadow-[0_6px_16px_-4px_rgba(69,153,130,0.28)]"
          >
            Pick a seat
          </Button>
        </footer>
      </article>

      <SeatBookingModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        seats={seats}
        onConfirm={onConfirm}
      />
    </>
  );
}
