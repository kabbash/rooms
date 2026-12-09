import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import {
  SeatPicker,
  type SeatPickerProps,
} from "@/components/bookings/seat-picker";
import type { SeatAvailabilityDto } from "@/domain/bookings/bookings.types";

const normalSeats: SeatAvailabilityDto[] = [
  { id: "seat-1", number: 1, state: "free" },
  {
    id: "seat-2",
    number: 2,
    state: "taken",
    holder: { name: "Rawda Mohamed" },
  },
  { id: "seat-3", number: 3, state: "free" },
  { id: "seat-4", number: 4, state: "free" },
  {
    id: "seat-5",
    number: 5,
    state: "taken",
    holder: { name: "Saria AlAbbar" },
  },
  { id: "seat-6", number: 6, state: "free" },
  { id: "seat-7", number: 7, state: "free" },
  { id: "seat-8", number: 8, state: "free" },
  {
    id: "seat-9",
    number: 9,
    state: "taken",
    holder: { name: "Amira Hassan" },
  },
  { id: "seat-10", number: 10, state: "free" },
];

const emptyRoomSeats: SeatAvailabilityDto[] = Array.from(
  { length: 10 },
  (_, index) => ({
    id: `seat-${index + 1}`,
    number: index + 1,
    state: "free" as const,
  }),
);

const fullRoomSeats: SeatAvailabilityDto[] = Array.from(
  { length: 10 },
  (_, index): SeatAvailabilityDto =>
    index === 4
      ? {
          id: `seat-${index + 1}`,
          number: index + 1,
          state: "yours",
        }
      : {
          id: `seat-${index + 1}`,
          number: index + 1,
          state: "taken",
          holder: { name: `Employee ${index + 1}` },
        },
);

function ControlledSeatPicker({
  seats,
  value: initialValue,
  onChange,
}: SeatPickerProps) {
  const [value, setValue] = useState(initialValue);

  return (
    <div className="mx-auto w-fit">
      <SeatPicker
        seats={seats}
        value={value}
        onChange={(seatNumber) => {
          onChange(seatNumber);
          setValue(seatNumber);
        }}
      />
    </div>
  );
}

const meta = {
  title: "Bookings/SeatPicker",
  component: SeatPicker,
  tags: ["autodocs"],
  args: {
    seats: normalSeats,
    value: null,
    onChange: fn(),
  },
  render: (args) => <ControlledSeatPicker {...args} />,
} satisfies Meta<typeof SeatPicker>;

export default meta;

type Story = StoryObj<typeof meta>;

export const NormalAvailability: Story = {
  args: { seats: normalSeats, value: null, onChange: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const takenSeat = canvas.getByRole("radio", {
      name: "Seat 2, taken by Rawda Mohamed",
    });
    const firstFreeSeat = canvas.getByRole("radio", { name: "Seat 1, free" });
    const thirdSeat = canvas.getByRole("radio", { name: "Seat 3, free" });
    const eighthSeat = canvas.getByRole("radio", { name: "Seat 8, free" });

    await expect(takenSeat).toBeDisabled();
    firstFreeSeat.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(thirdSeat).toHaveFocus();
    await expect(args.onChange).toHaveBeenCalledWith(3);

    await userEvent.keyboard("{ArrowDown}");
    await expect(eighthSeat).toHaveFocus();
    await expect(args.onChange).toHaveBeenCalledWith(8);
  },
};

export const OneSelectedSeat: Story = {
  args: { seats: normalSeats, value: 3, onChange: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const selectedSeat = canvas.getByRole("radio", {
      name: "Seat 3, selected",
    });
    const fourthSeat = canvas.getByRole("radio", { name: "Seat 4, free" });

    await expect(selectedSeat).toHaveAttribute("aria-checked", "true");
    await userEvent.click(fourthSeat);
    await expect(args.onChange).toHaveBeenCalledWith(4);
    await expect(
      canvas.getByRole("radio", { name: "Seat 4, selected" }),
    ).toHaveAttribute("aria-checked", "true");
  },
};

export const EmptyRoom: Story = {
  args: { seats: emptyRoomSeats, value: null, onChange: fn() },
};

export const FullRoom: Story = {
  args: { seats: fullRoomSeats, value: null, onChange: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("radio", { name: "Seat 5, your existing booking" }),
    ).toBeDisabled();
  },
};

export const NoAvailability: Story = {
  args: { seats: [], value: null, onChange: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("status").textContent,
    ).toBe("No seat availability to show.");
  },
};

async function expectTwoByFiveLayout(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const group = canvas.getByRole("radiogroup");
  const seatRadios = canvas.getAllByRole("radio");
  const firstRow = seatRadios.slice(0, 5);
  const secondRow = seatRadios.slice(5, 10);
  const columnPositions = new Set(
    firstRow.map((radio) => Math.round(radio.getBoundingClientRect().left)),
  );
  const firstRowBottom = seatRadios[4]?.getBoundingClientRect().bottom;
  const secondRowTop = seatRadios[5]?.getBoundingClientRect().top;
  const divider = group.querySelector<HTMLElement>("[data-seat-divider]");

  await expect(columnPositions.size).toBe(5);
  await expect(seatRadios).toHaveLength(10);
  await expect(seatRadios[0]?.getBoundingClientRect().width).toBe(72);
  await expect(divider).not.toBeNull();
  if (!divider || firstRowBottom === undefined || secondRowTop === undefined) {
    throw new Error("The two seat rows and divider must render together.");
  }

  const firstGrid = firstRow[0]?.parentElement;
  const secondGrid = secondRow[0]?.parentElement;
  if (!firstGrid || !secondGrid) throw new Error("Seat rows must have grid containers.");

  const firstRowGaps = firstRow.slice(1).map((seat, index) =>
    Math.round(
      seat.getBoundingClientRect().left - firstRow[index]!.getBoundingClientRect().right,
    ),
  );
  const secondRowGaps = secondRow.slice(1).map((seat, index) =>
    Math.round(
      seat.getBoundingClientRect().left - secondRow[index]!.getBoundingClientRect().right,
    ),
  );
  await expect(window.getComputedStyle(firstGrid).columnGap).toBe("16px");
  await expect(window.getComputedStyle(secondGrid).columnGap).toBe("16px");
  await expect(firstRowGaps).toEqual([16, 16, 16, 16]);
  await expect(secondRowGaps).toEqual([16, 16, 16, 16]);

  const dividerRect = divider.getBoundingClientRect();
  await expect(dividerRect.height).toBe(6);
  await expect(dividerRect.width).toBe(Math.min(520, window.innerWidth - 32));
  await expect(dividerRect.top - firstRowBottom).toBe(16);
  await expect(secondRowTop - dividerRect.bottom).toBe(16);
}

export const MobileLayout390: Story = {
  args: { seats: emptyRoomSeats, value: null, onChange: fn() },
  parameters: { viewport: { defaultViewport: "mobile" } },
  play: async ({ canvasElement }) => {
    await expect(window.innerWidth).toBe(390);
    await expectTwoByFiveLayout(canvasElement);
  },
};

export const DesktopLayout1440: Story = {
  args: { seats: emptyRoomSeats, value: null, onChange: fn() },
  parameters: { viewport: { defaultViewport: "desktop" } },
  play: async ({ canvasElement }) => {
    await expect(window.innerWidth).toBe(1440);
    await expectTwoByFiveLayout(canvasElement);
  },
};
