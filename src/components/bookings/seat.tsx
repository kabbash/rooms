import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import type { SeatHolderDto, SeatVisualState } from "@/domain/bookings/bookings.types";
import { cn } from "@/lib/cn";

export type SeatProps = {
  number: number;
  state: SeatVisualState;
  holder?: SeatHolderDto;
  onSelect: () => void;
  tabIndex?: 0 | -1;
};

const stateStyles: Record<SeatVisualState, string> = {
  free: "border border-line-brand-subtle bg-brand-subtle text-fg-brand hover:bg-brand-subtle",
  selected: "border-2 border-line-brand bg-brand text-fg-on-brand",
  taken: "border border-line bg-muted text-fg-tertiary cursor-not-allowed",
  yours: "border-2 border-fg-info bg-info-subtle text-fg-info cursor-not-allowed",
};

function seatAccessibleName(
  number: number,
  state: SeatVisualState,
  holder?: SeatHolderDto,
): string {
  switch (state) {
    case "free":
      return `Seat ${number}, free`;
    case "selected":
      return `Seat ${number}, selected`;
    case "taken":
      return holder
        ? `Seat ${number}, taken by ${holder.name}`
        : `Seat ${number}, taken`;
    case "yours":
      return `Seat ${number}, your existing booking`;
  }
}

/**
 * One seat option for the booking picker. The picker derives `selected` from
 * its controlled value; only free and selected seats can be chosen.
 */
export function Seat({
  number,
  state,
  holder,
  onSelect,
  tabIndex = 0,
}: SeatProps) {
  const unavailable = state === "taken" || state === "yours";

  return (
    <button
      type="button"
      role="radio"
      aria-label={seatAccessibleName(number, state, holder)}
      aria-checked={state === "selected"}
      aria-disabled={unavailable}
      disabled={unavailable}
      tabIndex={tabIndex}
      onClick={onSelect}
      className={cn(
        "flex h-20 w-[72px] cursor-pointer flex-col items-center justify-center gap-[var(--spacing-2xs)] rounded-md text-label-sm font-sans font-medium leading-4 transition-colors focus-visible:focus-ring disabled:cursor-not-allowed",
        stateStyles[state],
      )}
    >
      {state === "taken" ? (
        <span className="[&>span]:border-2 [&>span]:border-surface [&>span]:bg-brand-subtle">
          <Avatar
            name={
              holder?.photoUrl
                ? holder.name
                : avatarInitialsName(holder?.name ?? "Unknown")
            }
            src={holder?.photoUrl ?? undefined}
            size={32}
          />
        </span>
      ) : (
        <Icon name="armchair" size={24} />
      )}
      <span>Seat {number}</span>
    </button>
  );
}

/** Adapt the Avatar's initials behavior to display the first two name characters. */
function avatarInitialsName(name: string): string {
  return Array.from(name.trim()).slice(0, 2).join(" ") || "Unknown";
}
