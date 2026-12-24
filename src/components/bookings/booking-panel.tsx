"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { GetRoomOpenWindowsResult } from "@/domain/bookings/actions/get-room-open-windows-action";
import type { RoomCardDto } from "@/domain/rooms/rooms.types";
import { Button } from "@/components/ui/button";
import { EquipmentTag } from "@/components/ui/equipment-tag";
import { Icon } from "@/components/ui/icon";
import { SelectField } from "@/components/ui/select-field";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { TextInput } from "@/components/ui/text-input";
import { TimeSlot } from "@/components/rooms/time-slot";
import { useOfficeTimezone } from "@/components/providers/office-timezone-provider";
import {
  getAvailableBookingTimes,
  isOfficeDateTimeInPast,
  formatOfficeDate,
  formatDuration,
  formatOfficeTime,
  fromOfficeLocal,
  getOfficeLocalDateTime,
  OFFICE_HOURS,
} from "@/lib/time";
import { isWithinOfficeHours } from "@/domain/bookings/bookings.rules";

type LoadWindowsInput = { roomId: string; day: string };
export type BookingWindowLoader = (
  input: LoadWindowsInput,
) => Promise<GetRoomOpenWindowsResult>;

export type BookingPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  room: RoomCardDto;
  floorNumber: number;
  holderName: string | null;
  initialAt?: string | null;
  returnFocusTarget?: HTMLElement | null;
  roomUnavailableMessage?: string;
  /** Pass getRoomOpenWindowsAction in the app; stories can provide deterministic fixtures. */
  loadWindows: BookingWindowLoader;
};

const WINDOW_LENGTH_MINUTES = 30;
const WINDOW_CADENCE_MINUTES = 30;
const HOUR_SUGGESTION_MINUTES = 60;
const TIME_CADENCE_MINUTES = OFFICE_HOURS.stepMinutes;
const OFFICE_START_MINUTES = Number(OFFICE_HOURS.start.slice(0, 2)) * 60;
const OFFICE_END_MINUTES = Number(OFFICE_HOURS.end.slice(0, 2)) * 60;

type Slot = {
  start: string;
  end: string;
  state: "default" | "unavailable";
};

type InitialBookingSelection = { date: string; start: string | null };

function getInitialBookingSelection(
  initialAt: string | null | undefined,
  timezone: string,
  now: Date,
): InitialBookingSelection | null {
  if (!initialAt) return null;

  const preview = new Date(initialAt);
  if (
    !Number.isFinite(preview.getTime()) ||
    preview <= now ||
    !isWithinOfficeHours(preview, timezone)
  ) {
    return null;
  }

  const local = getOfficeLocalDateTime(preview, timezone);
  return {
    date: local.date,
    start: local.time < OFFICE_HOURS.end ? local.time : null,
  };
}

function timeAt(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function minutesAt(time: string): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

function hasAvailableCoverage(
  day: string,
  startTime: string,
  endTime: string,
  timezone: string,
  intervals: Extract<GetRoomOpenWindowsResult, { ok: true }>["manualIntervals"],
): boolean {
  const start = fromOfficeLocal(day, startTime, timezone).getTime();
  const end = fromOfficeLocal(day, endTime, timezone).getTime();
  if (end <= start) return false;

  const ranges = intervals
    .map((window) => ({
      start: new Date(window.startsAt).getTime(),
      end: new Date(window.endsAt).getTime(),
    }))
    .sort((left, right) => left.start - right.start);
  let coveredUntil = start;

  for (const range of ranges) {
    if (range.end <= coveredUntil) continue;
    if (range.start > coveredUntil) return false;
    coveredUntil = Math.max(coveredUntil, range.end);
    if (coveredUntil >= end) return true;
  }

  return false;
}

function createHourSuggestions(slots: Slot[]): Slot[] {
  const suggestions: Slot[] = [];

  for (let index = 0; index < slots.length - 1; index += 1) {
    const first = slots[index]!;
    const second = slots[index + 1]!;
    if (
      first.state === "default" &&
      second.state === "default" &&
      first.end === second.start &&
      minutesAt(second.end) - minutesAt(first.start) === HOUR_SUGGESTION_MINUTES
    ) {
      suggestions.push({ start: first.start, end: second.end, state: "default" });
    }
  }

  return suggestions;
}

function createSlots(
  day: string,
  timezone: string,
  availableWindows: Extract<GetRoomOpenWindowsResult, { ok: true }>['windows'],
): Slot[] {
  const availableStarts = new Set(availableWindows.map((window) => window.startsAt));
  const slots: Slot[] = [];

  for (
    let startMinutes = OFFICE_START_MINUTES;
    startMinutes + WINDOW_LENGTH_MINUTES <= OFFICE_END_MINUTES;
    startMinutes += WINDOW_CADENCE_MINUTES
  ) {
    const start = fromOfficeLocal(day, timeAt(startMinutes), timezone);
    const end = fromOfficeLocal(
      day,
      timeAt(startMinutes + WINDOW_LENGTH_MINUTES),
      timezone,
    );
    const startIso = start.toISOString();

    slots.push({
      start: formatOfficeTime(start, timezone),
      end: formatOfficeTime(end, timezone),
      state: availableStarts.has(startIso) ? "default" : "unavailable",
    });
  }

  return slots;
}

type AvailabilityState =
  | { status: "idle" }
  | { key: string; status: "error"; message: string }
  | {
      key: string;
      status: "ready";
      windows: Extract<GetRoomOpenWindowsResult, { ok: true }>["windows"];
      manualIntervals: Extract<
        GetRoomOpenWindowsResult,
        { ok: true }
      >["manualIntervals"];
    };

export function BookingPanel({
  open,
  onOpenChange,
  room,
  floorNumber,
  holderName,
  initialAt,
  returnFocusTarget,
  roomUnavailableMessage,
  loadWindows,
}: BookingPanelProps) {
  const timezone = useOfficeTimezone();
  const [initialSelection] = useState(() =>
    getInitialBookingSelection(initialAt, timezone, new Date()),
  );
  const initialSelectionRef = useRef(initialSelection);
  const [date, setDate] = useState(
    () => initialSelection?.date ?? getOfficeLocalDateTime(new Date(), timezone).date,
  );
  const [selectedStart, setSelectedStart] = useState<string | null>(null);
  const [selectedEnd, setSelectedEnd] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [popoverContainer, setPopoverContainer] = useState<Element | null>(null);
  const [availability, setAvailability] = useState<AvailabilityState>({
    status: "idle",
  });
  const requestNumber = useRef(0);
  const requestKey = `${room.id}:${date}:${retryKey}`;

  useEffect(() => {
    if (!open) return;

    const currentRequest = ++requestNumber.current;

    void loadWindows({ roomId: room.id, day: date })
      .then((result) => {
        if (requestNumber.current !== currentRequest) return;
        setAvailability(
          result.ok
            ? {
                key: requestKey,
                status: "ready",
                windows: result.windows,
                manualIntervals: result.manualIntervals,
              }
            : { key: requestKey, status: "error", message: result.error },
        );
      })
      .catch(() => {
        if (requestNumber.current !== currentRequest) return;
        setAvailability({
          key: requestKey,
          status: "error",
          message: "Couldn't load available times. Please try again.",
        });
      });

    return () => {
      requestNumber.current += 1;
    };
  }, [date, loadWindows, open, requestKey, room.id]);

  const today = getOfficeLocalDateTime(new Date(), timezone).date;
  const currentAvailability: AvailabilityState | { status: "loading" } =
    availability.status !== "idle" && availability.key === requestKey
      ? availability
      : { status: open ? "loading" : "idle" };
  const availableWindows = useMemo(
    () =>
      availability.status === "ready" && availability.key === requestKey
        ? availability.windows
        : [],
    [availability, requestKey],
  );
  const availableManualIntervals = useMemo(
    () =>
      availability.status === "ready" && availability.key === requestKey
        ? availability.manualIntervals
        : [],
    [availability, requestKey],
  );
  const slots = useMemo(
    () => createSlots(date, timezone, availableWindows),
    [availableWindows, date, timezone],
  );
  const selectedDay = formatOfficeDate(
    fromOfficeLocal(date, "08:00", timezone),
    timezone,
  );
  const now = new Date();
  const clockEligibleTimes = new Set(getAvailableBookingTimes(date, now, timezone));
  const officeTimes = Array.from(
    {
      length: (OFFICE_END_MINUTES - OFFICE_START_MINUTES) / TIME_CADENCE_MINUTES + 1,
    },
    (_, index) => timeAt(OFFICE_START_MINUTES + index * TIME_CADENCE_MINUTES),
  );
  const startOptions = officeTimes.map((time) => {
    const startMinutes = Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
    const end = timeAt(startMinutes + TIME_CADENCE_MINUTES);
    const hasTimeForBooking = startMinutes + TIME_CADENCE_MINUTES <= OFFICE_END_MINUTES;
    const available =
      hasTimeForBooking &&
      clockEligibleTimes.has(time) &&
      hasAvailableCoverage(
        date,
        time,
        end,
        timezone,
        availableManualIntervals,
      );

    return { value: time, label: time, disabled: !available };
  });
  const defaultStart = startOptions.find((option) => !option.disabled)?.value ?? null;
  const effectiveStart = selectedStart ?? defaultStart;

  useEffect(() => {
    const preview = initialSelectionRef.current;
    if (!preview || currentAvailability.status !== "ready") return;

    initialSelectionRef.current = null;
    if (preview.date !== date || !preview.start) return;

    const option = startOptions.find((candidate) => candidate.value === preview.start);
    if (!option || option.disabled) return;

    setSelectedStart((current) => current ?? option.value);
  }, [currentAvailability.status, date, startOptions]);

  const hourSuggestions = createHourSuggestions(slots).filter(
    (slot) =>
      clockEligibleTimes.has(slot.start) &&
      hasAvailableCoverage(
        date,
        slot.start,
        slot.end,
        timezone,
        availableManualIntervals,
      ),
  );
  const visibleHourSuggestions = hourSuggestions.slice(0, 6);
  const endOptions = officeTimes.map((time) => ({
    value: time,
    label: time,
    disabled:
      !effectiveStart ||
      time <= effectiveStart ||
      isOfficeDateTimeInPast(date, time, now, timezone) ||
      !hasAvailableCoverage(
        date,
        effectiveStart,
        time,
        timezone,
        availableManualIntervals,
      ),
  }));
  const effectiveEnd =
    selectedEnd &&
    endOptions.some((option) => option.value === selectedEnd && !option.disabled)
      ? selectedEnd
      : null;

  function selectDate(nextDate: string) {
    if (!nextDate) return;
    setDate(nextDate);
    setSelectedStart(null);
    setSelectedEnd(null);
  }

  function selectStart(nextStart: string) {
    const option = startOptions.find((candidate) => candidate.value === nextStart);
    if (!option || option.disabled) return;

    setSelectedStart(option.value);
    setSelectedEnd((current) => {
      if (!current || current <= option.value) return null;
      return (
        !isOfficeDateTimeInPast(date, current, new Date(), timezone) &&
        hasAvailableCoverage(
          date,
          option.value,
          current,
          timezone,
          availableManualIntervals,
        )
      )
        ? current
        : null;
    });
  }

  function selectQuickWindow(slot: Slot) {
    const currentSuggestion = hourSuggestions.find(
      (candidate) => candidate.start === slot.start && candidate.end === slot.end,
    );
    if (!currentSuggestion) return;

    setSelectedStart(currentSuggestion.start);
    setSelectedEnd(currentSuggestion.end);
  }

  function selectEnd(nextEnd: string) {
    const option = endOptions.find((candidate) => candidate.value === nextEnd);
    if (option && !option.disabled) setSelectedEnd(option.value);
  }

  const selectedDuration =
    effectiveStart && effectiveEnd
      ? formatDuration(
          fromOfficeLocal(date, effectiveStart, timezone),
          fromOfficeLocal(date, effectiveEnd, timezone),
        )
      : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        aria-describedby="booking-panel-description"
        className="sm:w-[520px]"
        onCloseAutoFocus={(event) => {
          if (!returnFocusTarget?.isConnected) return;
          event.preventDefault();
          returnFocusTarget.focus();
        }}
      >
        <SheetHeader className="shrink-0 gap-2 pr-16">
          <p className="font-sans text-overline text-fg-tertiary">
            BOOK A ROOM
          </p>
          <SheetTitle asChild>
            <h1 className="font-sans text-h1 not-italic text-fg">
              {room.displayName}
            </h1>
          </SheetTitle>
          <SheetDescription
            id="booking-panel-description"
            className="font-sans text-body-sm text-fg-secondary"
          >
            {room.code} · Floor {floorNumber}
          </SheetDescription>
        </SheetHeader>

        <div
          ref={setPopoverContainer}
          className="flex min-h-0 flex-1 flex-col"
        >
        <SheetBody className="space-y-6 py-6">
          {roomUnavailableMessage && (
            <p role="alert" className="rounded-md bg-danger-subtle p-3 text-body-sm text-fg-danger">
              {roomUnavailableMessage}
            </p>
          )}
          <section
            aria-label="Room information"
            className="flex flex-col items-start gap-[var(--spacing-sm)] self-stretch rounded-[var(--radius-lg)] bg-subtle p-[var(--spacing-md)]"
          >
            <div className="flex flex-wrap gap-x-4 gap-y-2 font-sans text-body-sm text-fg-secondary">
              <span className="inline-flex items-center gap-2">
                <Icon name="users" size={16} />
                {room.capacityLabel}
              </span>
              <span className="inline-flex items-center gap-2">
                <Icon name="layers" size={16} />
                Floor {floorNumber}
              </span>
            </div>
            {room.equipment.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {room.equipment.map((item) => (
                  <EquipmentTag
                    key={`${item.name}-${item.iconKey}`}
                    iconKey={item.iconKey}
                    label={item.name}
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="next-open-slots-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2
                id="next-open-slots-heading"
                className="text-label-md font-medium text-fg"
              >
                Today&apos;s next open slots
              </h2>
              {currentAvailability.status === "ready" && hourSuggestions.length > 0 && (
                <span className="text-label-sm text-fg-tertiary">
                  Showing {visibleHourSuggestions.length} of {hourSuggestions.length}
                </span>
              )}
            </div>

            {currentAvailability.status === "loading" && (
              <p role="status" className="text-body-sm text-fg-secondary">
                Loading available times…
              </p>
            )}
            {currentAvailability.status === "error" && (
              <div role="alert" className="space-y-3 rounded-md bg-danger-subtle p-3">
                <p className="text-body-sm text-fg-danger">
                  {currentAvailability.message}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setRetryKey((key) => key + 1)}
                >
                  Try again
                </Button>
              </div>
            )}
            {currentAvailability.status === "ready" && hourSuggestions.length === 0 && (
              <p role="status" className="text-body-sm text-fg-secondary">
                No one-hour windows are available on this date.
              </p>
            )}
            {currentAvailability.status === "ready" && visibleHourSuggestions.length > 0 && (
              <div
                role="group"
                aria-label="Today's next open slots"
                className="flex flex-wrap gap-2"
              >
                {visibleHourSuggestions.map((slot) => (
                  <TimeSlot
                    key={slot.start}
                    start={slot.start}
                    end={slot.end}
                    state={
                      slot.start === effectiveStart && slot.end === effectiveEnd
                        ? "selected"
                        : "default"
                    }
                    onClick={() => selectQuickWindow(slot)}
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="manual-time-heading" className="space-y-4">
            <h2 id="manual-time-heading" className="font-sans text-body-md font-semibold text-fg">
              Or choose a date &amp; time
            </h2>
            <SelectField
              type="date"
              label="Date"
              value={date}
              minValue={today}
              onChange={selectDate}
              popoverContainer={popoverContainer ?? undefined}
            />
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                label="Start"
                icon="clock"
                options={startOptions}
                value={effectiveStart ?? ""}
                placeholder=""
                onChange={selectStart}
                disabled={currentAvailability.status !== "ready"}
                popoverContainer={popoverContainer ?? undefined}
              />
              <SelectField
                label="End"
                icon="clock"
                options={endOptions}
                value={effectiveEnd ?? ""}
                placeholder=""
                onChange={selectEnd}
                disabled={currentAvailability.status !== "ready" || !effectiveStart}
                popoverContainer={popoverContainer ?? undefined}
              />
            </div>
          </section>

          <TextInput
            label="Booking title (optional)"
            value={title}
            maxLength={100}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Add a title"
            helper={`${title.length}/100 characters`}
          />

          <section
            aria-label="Booking holder"
            className="flex items-center gap-[var(--spacing-xs)] self-stretch rounded-[var(--radius-md)] border border-line bg-subtle p-[var(--spacing-sm)]"
          >
            <Icon name="user" size={18} className="text-fg-secondary" />
            <p className="font-sans text-body-sm text-fg-secondary">
              {holderName ? (
                <><span>{holderName}</span> <span>(You)</span></>
              ) : (
                <span>Current user unavailable</span>
              )}
            </p>
          </section>

          <p className="px-[var(--spacing-md)] text-label-sm text-fg-secondary">
            Only Admins can book on behalf of someone else.
          </p>

          <div className="flex items-start gap-[10px] self-stretch rounded-[var(--radius-md)] bg-info-subtle px-[var(--spacing-md)] py-[var(--spacing-sm)] text-body-sm text-fg-info">
            <Icon
              name="refresh"
              size={18}
              strokeWidth={2}
              className="mt-0.5 flex size-[18px] shrink-0 items-center justify-center text-fg-info"
            />
            <p className="font-sans">
              A Google Calendar event for Cairo will be created and added to your calendar. Changes in either place stay in sync.
            </p>
          </div>
        </SheetBody>
        </div>

        <SheetFooter className="shrink-0 flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-label-md font-medium text-fg">
              {effectiveStart
                ? effectiveEnd
                  ? `${selectedDay} · ${effectiveStart} – ${effectiveEnd}`
                  : `${selectedDay} · ${effectiveStart} · Choose an end time`
                : "Choose a start and end time"}
            </p>
            <p className="text-label-sm text-fg-tertiary">
              {room.displayName}{selectedDuration ? ` · ${selectedDuration}` : ""}
            </p>
          </div>
          <div className="flex w-full gap-3 sm:w-auto">
            <Button
              type="button"
              variant="secondary"
              size="md"
              className="min-w-0 flex-1 sm:flex-none"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              className="min-w-0 flex-1 sm:flex-none"
              disabled
              aria-disabled="true"
            >
              Confirm booking
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
