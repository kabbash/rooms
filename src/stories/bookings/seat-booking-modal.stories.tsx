import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import {
  SeatBookingModal,
  type SeatBookingModalProps,
} from "@/components/bookings/seat-booking-modal";
import type { SeatAvailabilityDto } from "@/domain/bookings/bookings.types";
import { OfficeTimezoneProvider } from "@/components/providers/office-timezone-provider";
import {
  getAvailableBookingTimes,
  getOfficeLocalDateTime,
  getQuarterHourTimes,
} from "@/lib/time";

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
  { id: "seat-9", number: 9, state: "taken", holder: { name: "Amir Salah" } },
  { id: "seat-10", number: 10, state: "free" },
];

const fullRoomSeats: SeatAvailabilityDto[] = Array.from(
  { length: 10 },
  (_, index) => ({
    id: `seat-${index + 1}`,
    number: index + 1,
    state: "taken" as const,
    holder: { name: `Employee ${index + 1}` },
  }),
);

const futureDate = "2099-01-01";

function ControlledForm(args: SeatBookingModalProps) {
  const [open, setOpen] = useState(args.open);

  return (
    <SeatBookingModal
      {...args}
      open={open}
      onOpenChange={(nextOpen) => {
        args.onOpenChange(nextOpen);
        setOpen(nextOpen);
      }}
    />
  );
}

const meta = {
  title: "Bookings/SeatBookingModal",
  component: SeatBookingModal,
  tags: ["autodocs"],
  args: {
    open: true,
    seats: normalSeats,
    onOpenChange: fn(),
    onConfirm: fn(),
  },
  render: (args) => (
    <OfficeTimezoneProvider timezone="Africa/Cairo">
      <ControlledForm {...args} />
    </OfficeTimezoneProvider>
  ),
} satisfies Meta<typeof SeatBookingModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async () => {
    const canvas = within(document.body);
    const seatSurface = document.querySelector<HTMLElement>(
      'section[aria-label="Choose a seat"] > div',
    );
    const indicators = Array.from(
      document.querySelectorAll<HTMLElement>(
        'ul[aria-label="Seat states"] li span',
      ),
    );
    const takeNext = canvas.getByRole("button", {
      name: "Take next open seat",
    });
    const fieldValues = Array.from(
      document.querySelectorAll<HTMLElement>("span.text-body-md"),
    );
    const fieldIcons = Array.from(
      document.querySelectorAll<SVGElement>(
        'section[aria-label="Booking date and time"] svg',
      ),
    );

    await expect(canvas.getByText("7 of 10 free")).toBeInTheDocument();
    await expect(indicators).toHaveLength(4);
    for (const indicator of indicators) {
      const styles = window.getComputedStyle(indicator);
      await expect(styles.width).toBe("14px");
      await expect(styles.height).toBe("14px");
      await expect(styles.borderRadius).toBe("4px");
      await expect(styles.borderTopWidth).toBe("1px");
    }

    if (!seatSurface) throw new Error("The seat surface must be rendered.");
    await expect(window.getComputedStyle(seatSurface).borderRadius).toBe(
      "16px",
    );
    await expect(window.getComputedStyle(seatSurface).backgroundColor).toBe(
      "rgb(247, 246, 242)",
    );
    await expect(takeNext.querySelector("svg")).toBeNull();
    await expect(window.getComputedStyle(takeNext).color).toBe(
      "rgb(31, 107, 85)",
    );
    await expect(fieldValues).toHaveLength(3);
    for (const value of fieldValues) {
      const styles = window.getComputedStyle(value);
      await expect(styles.color).toBe("rgb(17, 24, 39)");
      await expect(styles.fontFamily.toLowerCase()).toContain("roboto");
      await expect(styles.fontSize).toBe("16px");
      await expect(styles.fontWeight).toBe("400");
      await expect(styles.lineHeight).toBe("24px");
    }
    for (const icon of fieldIcons) {
      const styles = window.getComputedStyle(icon);
      await expect(styles.display).toBe("flex");
      await expect(styles.width).toBe("18px");
      await expect(styles.height).toBe("18px");
      await expect(styles.justifyContent).toBe("center");
      await expect(styles.alignItems).toBe("center");
    }
  },
};

export const SelectedSeat: Story = {
  args: { initialValue: { date: futureDate, seatNumber: 7 } },
  play: async () => {
    const canvas = within(document.body);
    await expect(
      canvas.getByRole("radio", { name: "Seat 7, selected" }),
    ).toHaveAttribute("aria-checked", "true");
    await expect(
      canvas.getByRole("button", { name: "Confirm seat" }),
    ).toBeEnabled();
  },
};

export const NoSelectedSeat: Story = {
  play: async () => {
    const canvas = within(document.body);
    await expect(
      canvas.getByRole("button", { name: "Confirm seat" }),
    ).toBeDisabled();
    await expect(canvas.getByText(/No seat selected/)).toBeInTheDocument();
  },
};

export const FullyOccupiedRoom: Story = {
  args: { seats: fullRoomSeats },
  play: async () => {
    const canvas = within(document.body);
    await expect(
      canvas.getByRole("button", { name: "Take next open seat" }),
    ).toBeDisabled();
    await expect(
      canvas.getByRole("button", { name: "Confirm seat" }),
    ).toBeDisabled();
  },
};

export const DateAndTimeChanges: Story = {
  play: async () => {
    const canvas = within(document.body);
    const today = getOfficeLocalDateTime(new Date(), "Africa/Cairo").date;
    const tomorrowDate = new Date(`${today}T00:00:00Z`);
    tomorrowDate.setUTCDate(tomorrowDate.getUTCDate() + 1);
    const tomorrowLabel = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).format(tomorrowDate);

    await userEvent.click(canvas.getByRole("button", { name: /Choose date:/ }));
    await userEvent.click(canvas.getByRole("button", { name: tomorrowLabel }));
    await userEvent.click(canvas.getByRole("button", { name: /From/ }));
    await userEvent.click(canvas.getByRole("option", { name: "14:00" }));
    await expect(canvas.getByText(/No seat selected/).textContent).toContain(
      "14:00",
    );
    await expect(
      canvas.getByText(/No seat selected/).textContent,
    ).not.toContain("Today");
  },
};

export const OfficeDateBounds: Story = {
  play: async () => {
    const canvas = within(document.body);
    const today = getOfficeLocalDateTime(new Date(), "Africa/Cairo").date;
    const todayDate = new Date(`${today}T00:00:00Z`);
    const yesterdayDate = new Date(todayDate);
    yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
    const tomorrowDate = new Date(todayDate);
    tomorrowDate.setUTCDate(tomorrowDate.getUTCDate() + 1);
    const getDayCell = (date: Date) => {
      const isOutsideMonth =
        date.getUTCMonth() !== todayDate.getUTCMonth() ||
        date.getUTCFullYear() !== todayDate.getUTCFullYear();
      const cell = canvas
        .getAllByRole("gridcell", { name: String(date.getUTCDate()) })
        .find(
          (candidate) =>
            Boolean(candidate.querySelector("[data-outside-month]")) ===
            isOutsideMonth,
        );

      expect(cell).toBeDefined();
      return cell!;
    };

    await userEvent.click(canvas.getByRole("button", { name: /Choose date:/ }));
    await expect(getDayCell(yesterdayDate)).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(getDayCell(todayDate)).not.toHaveAttribute("aria-disabled", "true");
    await expect(getDayCell(tomorrowDate)).not.toHaveAttribute("aria-disabled", "true");
  },
};

export const TodayTimeOptions: Story = {
  play: async () => {
    const canvas = within(document.body);
    const current = getOfficeLocalDateTime(new Date(), "Africa/Cairo");
    const checkTime = new Date();
    const availableTimes = getAvailableBookingTimes(current.date, checkTime, "Africa/Cairo");
    const passedTime = getQuarterHourTimes().find((time) => !availableTimes.includes(time));

    await userEvent.click(canvas.getByRole("button", { name: /From/ }));
    if (passedTime) {
      await expect(canvas.queryByRole("option", { name: passedTime })).not.toBeInTheDocument();
    }
    if (availableTimes[0]) {
      await expect(canvas.getByRole("option", { name: availableTimes[0] })).toBeInTheDocument();
    }
  },
};

export const InvalidDateCannotConfirm: Story = {
  args: {
    initialValue: { date: "2000-01-01", from: "13:30", to: "17:00", seatNumber: 1 },
  },
  play: async ({ args }) => {
    const canvas = within(document.body);
    await expect(canvas.getByRole("alert")).toHaveTextContent(/already passed/i);
    await expect(canvas.getByRole("button", { name: "Confirm seat" })).toBeDisabled();
    expect(args.onConfirm).not.toHaveBeenCalled();
  },
};

export const TakeNextOpenSeat: Story = {
  play: async () => {
    const canvas = within(document.body);
    await userEvent.click(
      canvas.getByRole("button", { name: "Take next open seat" }),
    );
    await expect(
      canvas.getByRole("radio", { name: "Seat 1, selected" }),
    ).toHaveAttribute("aria-checked", "true");
  },
};

export const ConfirmEnabled: Story = {
  args: {
    initialValue: { date: futureDate, from: "10:00", to: "10:15", seatNumber: 7 },
  },
  play: async ({ args }) => {
    const canvas = within(document.body);
    await userEvent.click(canvas.getByRole("button", { name: "Confirm seat" }));
    await expect(args.onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ seatNumber: 7, from: "10:00", to: "10:15" }),
    );
  },
};

export const ConfirmDisabled: Story = {
  play: async () => {
    await expect(
      within(document.body).getByRole("button", { name: "Confirm seat" }),
    ).toBeDisabled();
  },
};

export const CloseAction: Story = {
  play: async ({ args }) => {
    const canvas = within(document.body);
    await userEvent.click(
      canvas.getByRole("button", { name: "Close seat booking" }),
    );
    await expect(args.onOpenChange).toHaveBeenCalledWith(false);
    await expect(canvas.queryByRole("dialog")).not.toBeInTheDocument();
  },
};

export const DesktopLayout1440: Story = {
  parameters: { viewport: { defaultViewport: "desktop" } },
  play: async () => {
    await expect(window.innerWidth).toBe(1440);
    const dialog = within(document.body).getByRole("dialog");
    await expect(dialog.getBoundingClientRect().width).toBe(760);
    await expect(dialog).toHaveAttribute("dir", "ltr");
  },
};

export const MobileLayout390: Story = {
  parameters: { viewport: { defaultViewport: "mobile" } },
  play: async () => {
    await expect(window.innerWidth).toBe(390);
    const dialog = within(document.body).getByRole("dialog");
    await expect(dialog.getBoundingClientRect().width).toBeLessThanOrEqual(390);
    await expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
    await expect(dialog).toHaveAttribute("dir", "ltr");
  },
};
