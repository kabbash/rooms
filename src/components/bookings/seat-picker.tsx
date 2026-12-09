"use client";

import type { KeyboardEvent } from "react";
import { Seat } from "@/components/bookings/seat";
import type { SeatAvailabilityDto } from "@/domain/bookings/bookings.types";

export type SeatPickerProps = {
  seats: SeatAvailabilityDto[];
  value: number | null;
  onChange: (seatNumber: number) => void;
};

const SEATS_PER_ROW = 5;

function isFree(
  seat: SeatAvailabilityDto | undefined,
): seat is Extract<SeatAvailabilityDto, { state: "free" }> {
  return seat?.state === "free";
}

function getHorizontalTarget(
  seats: SeatAvailabilityDto[],
  index: number,
  direction: -1 | 1,
): number | null {
  const rowStart = Math.floor(index / SEATS_PER_ROW) * SEATS_PER_ROW;
  const rowLength = Math.min(SEATS_PER_ROW, seats.length - rowStart);
  const currentColumn = index - rowStart;

  for (let step = 1; step <= rowLength; step++) {
    const column = (currentColumn + direction * step + rowLength) % rowLength;
    const candidateIndex = rowStart + column;

    if (isFree(seats[candidateIndex])) return candidateIndex;
  }

  return null;
}

function getVerticalTarget(
  seats: SeatAvailabilityDto[],
  index: number,
  direction: -1 | 1,
): number | null {
  const currentRow = Math.floor(index / SEATS_PER_ROW);
  const targetRow = (currentRow + direction + 2) % 2;
  const currentColumn = index % SEATS_PER_ROW;
  const targetRowStart = targetRow * SEATS_PER_ROW;
  const targetRowEnd = Math.min(targetRowStart + SEATS_PER_ROW, seats.length);

  if (targetRowStart >= targetRowEnd) return null;

  const candidateIndices = Array.from(
    { length: targetRowEnd - targetRowStart },
    (_, offset) => targetRowStart + offset,
  ).sort((a, b) => {
    const aDistance = Math.abs((a % SEATS_PER_ROW) - currentColumn);
    const bDistance = Math.abs((b % SEATS_PER_ROW) - currentColumn);
    return aDistance - bDistance || a - b;
  });

  return (
    candidateIndices.find((candidateIndex) => isFree(seats[candidateIndex])) ??
    null
  );
}

export function SeatPicker({ seats, value, onChange }: SeatPickerProps) {
  const orderedSeats = [...seats].sort((a, b) => a.number - b.number);
  const selectedIndex = orderedSeats.findIndex(
    (seat) => seat.state === "free" && seat.number === value,
  );
  const activeIndex =
    selectedIndex >= 0
      ? selectedIndex
      : orderedSeats.findIndex((seat) => seat.state === "free");

  function renderSeat(seat: SeatAvailabilityDto, index: number) {
    const isSelected = seat.state === "free" && seat.number === value;

    return (
      <Seat
        key={seat.id}
        number={seat.number}
        state={isSelected ? "selected" : seat.state}
        holder={
          seat.state === "taken" || seat.state === "yours"
            ? seat.holder
            : undefined
        }
        tabIndex={index === activeIndex ? 0 : -1}
        onSelect={() => {
          if (seat.state === "free") onChange(seat.number);
        }}
      />
    );
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const key = event.key;
    if (
      key !== "ArrowLeft" &&
      key !== "ArrowRight" &&
      key !== "ArrowUp" &&
      key !== "ArrowDown"
    ) {
      return;
    }

    const currentRadio =
      event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>('[role="radio"]')
        : null;
    const radios = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'),
    );
    const currentIndex = currentRadio ? radios.indexOf(currentRadio) : -1;

    if (currentIndex < 0) return;

    const direction: -1 | 1 = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1;
    const targetIndex =
      key === "ArrowLeft" || key === "ArrowRight"
        ? getHorizontalTarget(orderedSeats, currentIndex, direction)
        : getVerticalTarget(orderedSeats, currentIndex, direction);

    if (targetIndex === null) return;

    const targetRadio = radios[targetIndex];
    const targetSeat = orderedSeats[targetIndex];
    if (!targetRadio || !isFree(targetSeat)) return;

    event.preventDefault();
    targetRadio.focus();
    onChange(targetSeat.number);
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        role="radiogroup"
        aria-label="Choose a Silent Room seat"
        onKeyDown={handleKeyDown}
        className="flex flex-col items-center gap-4"
      >
        {orderedSeats.length > 0 && (
          <div className="grid w-fit grid-cols-[repeat(5,72px)] gap-x-4">
            {orderedSeats.slice(0, SEATS_PER_ROW).map(renderSeat)}
          </div>
        )}

        {orderedSeats.length > SEATS_PER_ROW && (
          <>
            <div
              data-seat-divider
              aria-hidden="true"
              className="h-[6px] w-[520px] max-w-[calc(100vw-32px)] bg-line-strong rounded"
            />
            <div className="grid w-fit grid-cols-[repeat(5,72px)] gap-x-4">
              {orderedSeats
                .slice(SEATS_PER_ROW, SEATS_PER_ROW * 2)
                .map((seat, index) => renderSeat(seat, index + SEATS_PER_ROW))}
            </div>
          </>
        )}
      </div>

      {orderedSeats.length === 0 && (
        <p role="status" className="text-body-sm text-fg-tertiary">
          No seat availability to show.
        </p>
      )}
    </div>
  );
}
