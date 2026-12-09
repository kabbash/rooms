"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import type { SeatAvailabilityDto } from "@/domain/bookings/bookings.types";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { StatusBadge } from "@/components/ui/status-badge";
import { SelectField } from "@/components/ui/select-field";
import { SeatPicker } from "@/components/bookings/seat-picker";
import { useOfficeTimezone } from "@/components/providers/office-timezone-provider";
import {
  getAvailableBookingTimes,
  getBookingDateTimeError,
  getOfficeLocalDateTime,
} from "@/lib/time";

export type SeatBookingValues = {
  date: string;
  from: string;
  to: string;
  seatNumber: number;
};

export type SeatBookingModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  seats: SeatAvailabilityDto[];
  initialValue?: Partial<SeatBookingValues>;
  onConfirm?: (values: SeatBookingValues) => void;
};

function formatSummaryDate(date: string, today: string): string {
  if (date === today) return "Today";
  if (!date) return "Choose a date";

  const parsed = new Date(`${date}T00:00:00`);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
  }).format(parsed);
}

function SeatStateLegend() {
  const states = [
    { name: "Free", style: "border-fg-brand bg-brand-subtle" },
    { name: "Selected", style: "border-line-brand bg-brand" },
    { name: "Taken", style: "border-line bg-muted" },
    { name: "Yours", style: "border-fg-info bg-info-subtle" },
  ];

  return (
    <ul aria-label="Seat states" className="flex flex-wrap items-center gap-4">
      {states.map((state) => (
        <li key={state.name} className="flex items-center gap-2 text-label-sm text-fg-secondary">
          <span
            aria-hidden="true"
            className={`size-[14px] rounded-[4px] border ${state.style}`}
          />
          {state.name}
        </li>
      ))}
    </ul>
  );
}

export function SeatBookingModal({
  open,
  onOpenChange,
  seats,
  initialValue,
  onConfirm,
}: SeatBookingModalProps) {
  const timezone = useOfficeTimezone();
  const [now, setNow] = useState(() => new Date());
  const officeNow = getOfficeLocalDateTime(now, timezone);
  const [popoverContainer, setPopoverContainer] = useState<Element | null>(null);
  const initialDate = initialValue?.date ?? officeNow.date;
  const initialTimes = getAvailableBookingTimes(initialDate, now, timezone);
  const [date, setDate] = useState(initialDate);
  const [from, setFrom] = useState(initialValue?.from ?? initialTimes[0] ?? "");
  const [to, setTo] = useState(initialValue?.to ?? initialTimes[1] ?? "");
  const [selectedSeat, setSelectedSeat] = useState<number | null>(
    initialValue?.seatNumber ?? null,
  );

  useEffect(() => {
    if (!open) return;
    const refreshNow = () => setNow(new Date());
    refreshNow();
    const interval = window.setInterval(refreshNow, 15_000);
    return () => window.clearInterval(interval);
  }, [open]);

  const selectedSeatIsFree = seats.some(
    (seat) => seat.number === selectedSeat && seat.state === "free",
  );
  const selectedSeatNumber = selectedSeatIsFree ? selectedSeat : null;
  const nextFreeSeat = seats
    .filter((seat) => seat.state === "free")
    .sort((a, b) => a.number - b.number)[0];
  const freeSeatCount = seats.filter((seat) => seat.state === "free").length;
  const selectedDateLabel = formatSummaryDate(date, officeNow.date);
  const availableTimes = getAvailableBookingTimes(date, now, timezone);
  const timeOptions = availableTimes.map((time) => ({ value: time, label: time }));
  const dateTimeError = getBookingDateTimeError(date, from, to, now, timezone);

  function handleConfirm() {
    const confirmationTime = new Date();
    setNow(confirmationTime);
    if (
      selectedSeatNumber === null ||
      getBookingDateTimeError(date, from, to, confirmationTime, timezone)
    ) return;
    onConfirm?.({ date, from, to, seatNumber: selectedSeatNumber });
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-overlay" />
        <Dialog.Content
          dir="ltr"
          aria-describedby="seat-booking-description"
          ref={setPopoverContainer}
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[90dvh] w-[calc(100vw-32px)] max-w-[760px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-x-hidden overflow-y-auto rounded-[20px] bg-surface text-left shadow-[0_8px_24px_-4px_rgba(18,23,38,0.08)] outline-none"
        >
          <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-6">
            <div>
              <p className="text-label-sm font-semibold tracking-[1.2px] text-fg-tertiary">
                SEAT BOOKING
              </p>
              <Dialog.Title className="mt-1 font-sans text-[24px] font-bold leading-8 tracking-[-0.25px] text-fg">
                Silent Room
              </Dialog.Title>
              <Dialog.Description
                id="seat-booking-description"
                className="mt-1 text-body-sm text-fg-secondary"
              >
                Pick any free seat for your time window. Each seat is booked on its own.
              </Dialog.Description>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <StatusBadge status="fewSeats">
                {freeSeatCount} of {seats.length} free
              </StatusBadge>
              <Dialog.Close asChild>
                <IconButton
                  aria-label="Close seat booking"
                  icon="x"
                  className="border-0 bg-subtle text-fg-secondary"
                />
              </Dialog.Close>
            </div>
          </header>

          <main className="flex flex-col gap-6 px-6 py-6">
            <section aria-label="Booking date and time" className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-3">
              <SelectField
                type="date"
                label="Date"
                value={date}
                minValue={officeNow.date}
                onChange={setDate}
                popoverContainer={popoverContainer ?? undefined}
              />
              <SelectField
                label="From"
                options={timeOptions}
                value={from}
                onChange={setFrom}
                icon="clock"
                popoverContainer={popoverContainer ?? undefined}
              />
              <SelectField
                label="To"
                options={timeOptions}
                value={to}
                onChange={setTo}
                icon="clock"
                popoverContainer={popoverContainer ?? undefined}
              />
            </section>

            {dateTimeError && (
              <p role="alert" className="-mt-4 text-label-sm font-medium text-fg-danger">
                {dateTimeError}
              </p>
            )}

            <section aria-label="Choose a seat" className="flex min-w-0 flex-col gap-4">
              <div className="w-full rounded-lg bg-subtle p-4">
                <div className="max-w-full overflow-x-auto">
                  <SeatPicker
                    seats={seats}
                    value={selectedSeatNumber}
                    onChange={setSelectedSeat}
                  />
                </div>
              </div>
              <SeatStateLegend />
            </section>
          </main>

          <footer className="mt-auto flex flex-col items-stretch gap-3 border-t border-line px-6 py-4 md:flex-row md:items-center">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={!nextFreeSeat}
              onClick={() => nextFreeSeat && setSelectedSeat(nextFreeSeat.number)}
              className="shrink-0 px-4 py-2 text-fg-brand"
            >
              Take next open seat
            </Button>

            <div className="flex min-w-0 flex-1 flex-col gap-1 md:ml-auto md:items-end md:text-right">
              <p aria-live="polite" className="text-label-sm font-medium text-fg">
                {selectedSeatNumber === null
                  ? `No seat selected · ${selectedDateLabel} ${from} – ${to}`
                  : `Seat ${selectedSeatNumber} · ${selectedDateLabel} ${from} – ${to}`}
              </p>
              <p className="flex items-center gap-2 text-label-sm font-medium text-fg-tertiary">
                <span>Google Calendar sync is not connected yet.</span>
              </p>
            </div>

            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={selectedSeatNumber === null || Boolean(dateTimeError)}
              onClick={handleConfirm}
              className="shrink-0 px-4 py-2 shadow-[0_6px_16px_-4px_rgba(69,153,130,0.28)]"
            >
              Confirm seat
            </Button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
