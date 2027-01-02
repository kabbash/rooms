import { Button } from "@/components/ui/button";
import { EquipmentTag } from "@/components/ui/equipment-tag";
import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import type { RoomCardDto } from "@/domain/rooms/rooms.types";
import { HolderDetails } from "./holder-details";

type BookingCardInfo = {
  holder: string;
  avatarName: string;
  photoUrl?: string;
  date: string;
  timeRange: string;
  duration: string;
  until: string;
};

type RoomCardProps = {
  room: RoomCardDto;
  state?: "available" | "booked" | "yours";
  icon?: "door" | "seat";
  floor: number;
  freeUntil?: string;
  booking?: BookingCardInfo;
  nextFreeAt?: string;
  onBook?: () => void;
  onCancel?: () => void;
};

export function RoomCard({
  room,
  state,
  icon = "door",
  floor,
  freeUntil,
  booking,
  nextFreeAt,
  onBook,
  onCancel,
}: RoomCardProps) {
  const roomIcon = icon === "seat" ? "armchair" : "door";

  return (
    <article className="flex w-full max-w-[340px] flex-col items-start gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] p-[var(--spacing-lg)] shadow-[0_1px_3px_0_rgba(18,23,38,0.06)]">
      <div className="flex items-center justify-between gap-3 self-stretch">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-brand-subtle text-fg-brand">
            <Icon name={roomIcon} size={20} />
          </div>

          <div className="min-w-0">
            <h3 className="break-words text-h3">{room.displayName}</h3>
            <p className="break-words font-sans text-label-sm font-medium text-fg-tertiary">
              {room.code}
            </p>
          </div>
        </div>

        {state && (
          <div className="shrink-0">
            <StatusBadge status={state === "yours" ? "yourBooking" : state} />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-sans text-body-sm text-fg-secondary">
        <div className="flex items-center gap-2">
          <Icon name="users" size={16} />
          <span>{room.capacityLabel}</span>
        </div>

        <div className="flex items-center gap-2">
          <Icon name="layers" size={16} />
          <span>Floor {floor}</span>
        </div>
      </div>

      {room.equipment.length > 0 && (
        <div className="w-full min-w-0 flex flex-wrap gap-2">
          {room.equipment.map((item) => (
            <EquipmentTag
              key={item.name}
              iconKey={item.iconKey}
              label={item.name}
            />
          ))}
        </div>
      )}

      <div className="w-full border-t border-line" />

      {state === "available" && (
        <div className="flex w-full items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-fg-brand">
            <Icon name="clock" size={16} />
            <span className="text-body-sm font-medium">
              {freeUntil ? `Free until ${freeUntil}` : "Free all day"}
            </span>
          </div>

          <div className="shrink-0">
            <Button
              size="sm"
              variant="primary"
              disabled={!onBook}
              onClick={onBook}
              aria-label={`Book ${room.displayName}`}
            >
              Book
            </Button>
          </div>
        </div>
      )}

      {(state === "booked" || state === "yours") && booking && (
        <div className="flex w-full items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2">
            <HolderDetails
              holderName={booking.avatarName}
              photoUrl={booking.photoUrl}
              roomName={room.displayName}
              date={booking.date}
              timeRange={booking.timeRange}
              duration={booking.duration}
              bookedByYou={state === "yours"}
              until={booking.until}
            />

            <div className="min-w-0">
              <p className="break-words font-sans text-label-md font-medium text-fg">
                {" "}
                {booking.holder}
              </p>
              <p className="font-sans text-label-sm font-medium text-fg-secondary">
                {" "}
                {booking.timeRange} · {booking.duration}
              </p>
              {state === "booked" && nextFreeAt && (
                <p className="font-sans text-label-sm font-medium text-fg-tertiary">
                  {" "}
                  Free at {nextFreeAt}
                </p>
              )}
            </div>
          </div>

          {state === "yours" && (
            <div className="shrink-0">
              <Button
                size="sm"
                variant="danger"
                onClick={onCancel}
                aria-label={`Cancel booking for ${room.displayName}`}
              >
                Cancel
              </Button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
