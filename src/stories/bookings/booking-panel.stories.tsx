import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import {
  BookingPanel,
  type BookingPanelProps,
  type BookingWindowLoader,
} from "@/components/bookings/booking-panel";
import { OfficeTimezoneProvider } from "@/components/providers/office-timezone-provider";
import type { RoomCardDto } from "@/domain/rooms/rooms.types";
import {
  fromOfficeLocal,
  getAvailableBookingTimes,
  getOfficeLocalDateTime,
} from "@/lib/time";

const room: RoomCardDto = {
  id: "room-cairo-1",
  code: "Maadi Office-2-1",
  displayName: "Cairo",
  capacityLabel: "Up to 8 people",
  bookingType: "WHOLE_ROOM",
  equipment: [
    { name: "Display", iconKey: "monitor" },
    { name: "Presentation screen", iconKey: "presentation" },
  ],
  status: "AVAILABLE",
  freeUntil: null,
  currentBooking: [],
  seats: null,
  seatAvailability: [],
};

function createAvailableWindows(day: string, now: Date) {
  const timezone = "Africa/Cairo";
  const officeToday = getOfficeLocalDateTime(now, timezone).date;
  if (day < officeToday) {
    return { ok: true as const, windows: [], manualIntervals: [] };
  }

  const availableTimes = getAvailableBookingTimes(day, now, timezone);
  const firstManualStart = availableTimes.find((time) => {
    const startMinutes = minutesOf(time);
    return startMinutes >= 8 * 60 && startMinutes + 15 <= 20 * 60;
  });
  const firstQuickPickStart = availableTimes.find((time) => {
    const startMinutes = minutesOf(time);
    return startMinutes >= 8 * 60 && startMinutes + 30 <= 20 * 60;
  });

  if (!firstManualStart) {
    return { ok: true as const, windows: [], manualIntervals: [] };
  }

  const windows = [];
  if (firstQuickPickStart) {
    for (
      let startMinutes = 8 * 60;
      startMinutes + 30 <= 20 * 60 && windows.length < 14;
      startMinutes += 30
    ) {
      if (startMinutes < minutesOf(firstQuickPickStart)) continue;
      if (day !== officeToday && startMinutes === 12 * 60) continue;
      const startTime = `${String(Math.floor(startMinutes / 60)).padStart(2, "0")}:${String(startMinutes % 60).padStart(2, "0")}`;
      const endMinutes = startMinutes + 30;
      const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
      const start = fromOfficeLocal(day, startTime, timezone);
      const end = fromOfficeLocal(day, endTime, timezone);
      windows.push({ startsAt: start.toISOString(), endsAt: end.toISOString() });
    }
  }

  const manualIntervals = [];
  for (
    let startMinutes = minutesOf(firstManualStart);
    startMinutes + 15 <= 20 * 60;
    startMinutes += 15
  ) {
    if (
      day !== officeToday &&
      (startMinutes === 12 * 60 || startMinutes === 12 * 60 + 15)
    ) {
      continue;
    }
    const startTime = `${String(Math.floor(startMinutes / 60)).padStart(2, "0")}:${String(startMinutes % 60).padStart(2, "0")}`;
    const endMinutes = startMinutes + 15;
    const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
    manualIntervals.push({
      startsAt: fromOfficeLocal(day, startTime, timezone).toISOString(),
      endsAt: fromOfficeLocal(day, endTime, timezone).toISOString(),
    });
  }

  return { ok: true as const, windows, manualIntervals };
}

const availableWindows: BookingWindowLoader = async ({ day }) =>
  createAvailableWindows(day, new Date());

const oneWindow: BookingWindowLoader = async ({ day }) => ({
  ok: true,
  windows: [
    {
      startsAt: fromOfficeLocal(day, "08:00", "Africa/Cairo").toISOString(),
      endsAt: fromOfficeLocal(day, "08:30", "Africa/Cairo").toISOString(),
    },
  ],
  manualIntervals: [
    {
      startsAt: fromOfficeLocal(day, "08:00", "Africa/Cairo").toISOString(),
      endsAt: fromOfficeLocal(day, "08:15", "Africa/Cairo").toISOString(),
    },
    {
      startsAt: fromOfficeLocal(day, "08:15", "Africa/Cairo").toISOString(),
      endsAt: fromOfficeLocal(day, "08:30", "Africa/Cairo").toISOString(),
    },
  ],
});

const partialQuarterHourAvailability: BookingWindowLoader = async ({ day }) => ({
  ok: true,
  windows: [],
  manualIntervals: [
    {
      startsAt: fromOfficeLocal(day, "08:00", "Africa/Cairo").toISOString(),
      endsAt: fromOfficeLocal(day, "08:15", "Africa/Cairo").toISOString(),
    },
  ],
});

const noWindows: BookingWindowLoader = async () => ({
  ok: true,
  windows: [],
  manualIntervals: [],
});
const previewPrefillWindows: BookingWindowLoader = async ({ day }) => ({
  ok: true,
  windows: [],
  manualIntervals: ["08:00", "09:15", "09:30"].map((start) => {
    const startMinutes = minutesOf(start);
    const end = `${String(Math.floor((startMinutes + 15) / 60)).padStart(2, "0")}:${String((startMinutes + 15) % 60).padStart(2, "0")}`;
    return {
      startsAt: fromOfficeLocal(day, start, "Africa/Cairo").toISOString(),
      endsAt: fromOfficeLocal(day, end, "Africa/Cairo").toISOString(),
    };
  }),
});
let resolveLoadingWindows:
  | ((result: Awaited<ReturnType<BookingWindowLoader>>) => void)
  | undefined;
const loadingWindows: BookingWindowLoader = () =>
  new Promise((resolve) => {
    resolveLoadingWindows = resolve;
  });
const failedLoad: BookingWindowLoader = async () => ({
  ok: false,
  error: "Couldn't load available times. Please try again.",
});
const dateChangeLoader = fn(availableWindows);

function minutesOf(time: string): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

async function expectOptionNearListTop(option: HTMLElement, list: HTMLElement) {
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  const offset = option.getBoundingClientRect().top - list.getBoundingClientRect().top;
  await expect(offset).toBeGreaterThanOrEqual(-1);
  await expect(offset).toBeLessThanOrEqual(8);
}

function ControlledPanel(args: BookingPanelProps) {
  const [open, setOpen] = useState(args.open);
  return (
    <OfficeTimezoneProvider timezone="Africa/Cairo">
      <BookingPanel
        {...args}
        open={open}
        onOpenChange={(nextOpen) => {
          args.onOpenChange(nextOpen);
          setOpen(nextOpen);
        }}
      />
    </OfficeTimezoneProvider>
  );
}

function PanelOpenedByBookButton(args: BookingPanelProps) {
  const [open, setOpen] = useState(false);
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);

  return (
    <>
      <button ref={setTrigger} type="button" onClick={() => setOpen(true)}>
        Book Cairo
      </button>
      <OfficeTimezoneProvider timezone="Africa/Cairo">
        <BookingPanel
          {...args}
          open={open}
          onOpenChange={(nextOpen) => {
            args.onOpenChange(nextOpen);
            setOpen(nextOpen);
          }}
          returnFocusTarget={trigger}
        />
      </OfficeTimezoneProvider>
    </>
  );
}

const meta = {
  title: "Bookings/BookingPanel",
  component: BookingPanel,
  tags: ["autodocs"],
  args: {
    open: true,
    onOpenChange: fn(),
    room,
    floorNumber: 2,
    holderName: "Madonna Melad Mounir",
    loadWindows: availableWindows,
  },
  render: (args) => (
    <ControlledPanel key={`${args.room.id}:${args.initialAt ?? "today"}`} {...args} />
  ),
} satisfies Meta<typeof BookingPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AvailableWindows: Story = {
  play: async () => {
    const body = within(document.body);
    const canvas = within(body.getByRole("dialog", { name: "Cairo" }));
    const initialDateButton = canvas.getByRole("button", { name: /Choose date/ });
    const initialDateLabel = initialDateButton.getAttribute("aria-label");

    const todayStartButton = canvas.getByRole("button", { name: /Start/ });
    await userEvent.click(todayStartButton);
    const todayOptions = canvas.getAllByRole("option");
    await expect(todayOptions).toHaveLength(49);
    const firstAvailableOption = todayOptions.find(
      (option) => option.getAttribute("aria-disabled") !== "true",
    );
    if (firstAvailableOption) {
      await expect(firstAvailableOption).not.toHaveAttribute("aria-disabled", "true");
      await expectOptionNearListTop(firstAvailableOption, canvas.getByRole("listbox"));
      await expect(todayStartButton).toHaveTextContent(
        firstAvailableOption.textContent?.trim() ?? "",
      );
      for (const option of todayOptions.slice(0, todayOptions.indexOf(firstAvailableOption))) {
        await expect(option).toHaveAttribute("aria-disabled", "true");
      }
    } else {
      await expect(todayStartButton).toHaveTextContent(/^\s*$/);
    }
    await userEvent.click(todayStartButton);

    await userEvent.click(initialDateButton);
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await canvas.findByRole("button", {
      name: (name) => name.startsWith("Choose date:") && name !== initialDateLabel,
    });
    const quickPicks = await canvas.findByRole("group", {
      name: "Today's next open slots",
    });
    await expect(quickPicks.querySelectorAll("button")).toHaveLength(6);
    await expect(canvas.getByText("Showing 6 of 12")).toBeInTheDocument();
    for (const button of quickPicks.querySelectorAll("button")) {
      const [start, end] = button.getAttribute("aria-label")!.split(" to ");
      await expect(minutesOf(end!) - minutesOf(start!)).toBe(60);
    }
    await expect(canvas.getByRole("button", { name: /Start/ })).toHaveTextContent(
      "08:00",
    );
    await expect(canvas.getByRole("button", { name: /End/ })).toHaveTextContent(/^\s*$/);
    await expect(canvas.getByRole("button", { name: /End/ })).toBeEnabled();
    await expect(
      within(quickPicks).getByRole("button", { name: "08:00 to 09:00" }),
    ).toBeInTheDocument();
    const holder = canvas.getByRole("region", { name: "Booking holder" });
    await expect(holder).toHaveTextContent("Madonna Melad Mounir (You)");
    await expect(holder.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    await expect(window.getComputedStyle(holder).padding).toBe("12px");
    await expect(window.getComputedStyle(holder).borderRadius).toBe("12px");
    const overline = canvas.getByText("BOOK A ROOM");
    const title = canvas.getByRole("heading", { level: 1, name: "Cairo" });
    const manualHeading = canvas.getByRole("heading", {
      name: "Or choose a date & time",
    });
    const description = canvas.getByText("Maadi Office-2-1 · Floor 2");
    const roomInformation = canvas.getByRole("region", {
      name: "Room information",
    });
    const capacity = canvas.getByText("Up to 8 people");
    const floor = within(roomInformation).getByText("Floor 2");
    await expect(overline).toHaveClass(/text-overline/);
    await expect(title).toHaveClass(/text-h1/);
    await expect(window.getComputedStyle(overline).fontSize).toBe("12px");
    await expect(window.getComputedStyle(overline).fontWeight).toBe("600");
    await expect(window.getComputedStyle(overline).lineHeight).toBe("16px");
    await expect(window.getComputedStyle(overline).letterSpacing).toBe("1.2px");
    await expect(window.getComputedStyle(overline).textTransform).toBe("uppercase");
    await expect(window.getComputedStyle(title).fontSize).toBe("24px");
    await expect(window.getComputedStyle(title).fontWeight).toBe("700");
    await expect(window.getComputedStyle(title).lineHeight).toBe("32px");
    await expect(window.getComputedStyle(title).letterSpacing).toBe("-0.25px");
    await expect(window.getComputedStyle(title).fontStyle).toBe("normal");
    await expect(window.getComputedStyle(title).fontFamily.toLowerCase()).toContain(
      "roboto",
    );
    await expect(window.getComputedStyle(title).color).toBe("rgb(17, 24, 39)");
    await expect(document.fonts.check('700 24px "Roboto"')).toBe(true);
    const manualHeadingStyle = window.getComputedStyle(manualHeading);
    await expect(manualHeadingStyle.color).toBe("rgb(17, 24, 39)");
    await expect(manualHeadingStyle.fontSize).toBe("16px");
    await expect(manualHeadingStyle.fontStyle).toBe("normal");
    await expect(manualHeadingStyle.fontWeight).toBe("600");
    await expect(manualHeadingStyle.lineHeight).toBe("24px");
    await expect(manualHeadingStyle.fontFamily.toLowerCase()).toContain("roboto");
    for (const text of [description, capacity, floor]) {
      const style = window.getComputedStyle(text);
      await expect(style.fontSize).toBe("14px");
      await expect(style.fontWeight).toBe("400");
      await expect(style.lineHeight).toBe("20px");
      await expect(style.fontFamily.toLowerCase()).toContain("roboto");
    }
    for (const text of [capacity, floor]) {
      await expect(text.closest("span")?.querySelector("svg")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
    }

    await expect(window.getComputedStyle(roomInformation).padding).toBe("16px");
    await expect(window.getComputedStyle(roomInformation).borderRadius).toBe("16px");

    const quickPick = canvas.getByRole("button", { name: "08:00 to 09:00" });
    await userEvent.click(quickPick);
    await expect(quickPick).toHaveClass(/bg-brand/);
    await expect(canvas.getByRole("button", { name: /Start/ })).toHaveTextContent("08:00");
    await expect(canvas.getByRole("button", { name: /End/ })).toHaveTextContent("09:00");

    const startButton = canvas.getByRole("button", { name: /Start/ });
    await userEvent.click(startButton);
    await expect(canvas.getAllByRole("option")).toHaveLength(49);
    const startList = canvas.getByRole("listbox");
    const firstStartOption = canvas.getByRole("option", { name: "08:00" });
    await expect(firstStartOption).not.toHaveAttribute("aria-disabled", "true");
    const unavailableStart = canvas.getByRole("option", { name: "12:00" });
    await expect(unavailableStart).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await userEvent.click(unavailableStart);
    await expect(startButton).toHaveTextContent("08:00");
    startList.scrollTop = startList.scrollHeight;
    await userEvent.click(startButton);
    await userEvent.click(startButton);
    await expectOptionNearListTop(
      canvas.getByRole("option", { name: "08:00" }),
      canvas.getByRole("listbox"),
    );
    await userEvent.click(canvas.getByRole("option", { name: "09:15" }));
    await expect(canvas.getByRole("button", { name: /Start/ })).toHaveTextContent("09:15");
    await expect(canvas.getByRole("button", { name: /End/ })).toHaveTextContent(/^\s*$/);
    await userEvent.click(startButton);
    const reopenedStartList = canvas.getByRole("listbox");
    reopenedStartList.scrollTop = reopenedStartList.scrollHeight;
    await userEvent.click(startButton);
    await userEvent.click(startButton);
    await expectOptionNearListTop(
      canvas.getByRole("option", { name: "09:15" }),
      canvas.getByRole("listbox"),
    );
    await userEvent.click(startButton);

    const endButton = canvas.getByRole("button", { name: /End/ });
    await userEvent.click(endButton);
    await expect(await canvas.findByRole("option", { name: "10:45" })).toBeInTheDocument();
    const endList = canvas.getByRole("listbox");
    const firstEndOption = canvas.getByRole("option", { name: "09:30" });
    await expect(firstEndOption).not.toHaveAttribute("aria-disabled", "true");
    await expect(canvas.getByRole("option", { name: "09:00" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expectOptionNearListTop(firstEndOption, endList);
    await expect(canvas.getByRole("option", { name: "12:00" })).not.toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(canvas.getByRole("option", { name: "12:15" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await userEvent.click(canvas.getByRole("option", { name: "10:45" }));
    await expect(canvas.getByRole("button", { name: /End/ })).toHaveTextContent("10:45");

    await userEvent.click(endButton);
    await expectOptionNearListTop(
      canvas.getByRole("option", { name: "10:45" }),
      canvas.getByRole("listbox"),
    );
    await userEvent.click(endButton);

    await userEvent.click(canvas.getByRole("button", { name: /Start/ }));
    await userEvent.click(await canvas.findByRole("option", { name: "09:30" }));
    await expect(canvas.getByRole("button", { name: /End/ })).toHaveTextContent("10:45");

    await userEvent.click(canvas.getByRole("button", { name: /Start/ }));
    await userEvent.click(await canvas.findByRole("option", { name: "10:45" }));
    await expect(canvas.getByRole("button", { name: /Start/ })).toHaveTextContent("10:45");
    await expect(canvas.getByRole("button", { name: /End/ })).toHaveTextContent(/^\s*$/);
    await userEvent.click(canvas.getByRole("button", { name: /End/ }));
    await expect(await canvas.findByRole("option", { name: "11:00" })).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("option", { name: "11:00" }));
    await expect(canvas.getByRole("button", { name: /End/ })).toHaveTextContent("11:00");
    await expect(canvas.queryByLabelText(/Duration/i)).not.toBeInTheDocument();

    const adminInfo = canvas.getByText(
      "Only Admins can book on behalf of someone else.",
    );
    const calendarInfo = canvas.getByText(
      "A Google Calendar event for Cairo will be created and added to your calendar. Changes in either place stay in sync.",
    );
    await expect(adminInfo).toHaveClass(/text-label-sm/);
    await expect(adminInfo.closest("p")?.querySelector("svg")).toBeNull();
    const calendarBox = calendarInfo.parentElement;
    await expect(calendarBox).toHaveClass(/gap-\[10px\]/);
    await expect(calendarBox).toHaveClass(/rounded-\[var\(--radius-md\)\]/);
    await expect(calendarBox).toHaveClass(/bg-info-subtle/);
    await expect(calendarBox?.querySelector("svg")).toHaveClass(/lucide-refresh-ccw/);
    await expect(calendarBox?.querySelector("svg")).toHaveAttribute("stroke-width", "2");
    await expect(calendarBox?.querySelector("svg")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    await expect(window.getComputedStyle(calendarBox!).paddingTop).toBe("12px");
    await expect(window.getComputedStyle(calendarBox!).paddingLeft).toBe("16px");
    await expect(
      Boolean(holder.compareDocumentPosition(adminInfo) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);
    await expect(
      Boolean(adminInfo.compareDocumentPosition(calendarInfo) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);

    const confirmButton = canvas.getByRole("button", { name: "Confirm booking" });
    await expect(confirmButton).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await expect(meta.args.onOpenChange).toHaveBeenCalledWith(false);
  },
};

const previewDate = getOfficeLocalDateTime(
  new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
  "Africa/Cairo",
).date;

export const ManualChoicesWithoutHourSuggestion: Story = {
  args: {
    initialAt: fromOfficeLocal(previewDate, "08:00", "Africa/Cairo").toISOString(),
    loadWindows: oneWindow,
  },
  play: async () => {
    const canvas = within(document.body);
    const previewLabel = new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(fromOfficeLocal(previewDate, "08:00", "Africa/Cairo"));
    const dateButton = canvas.getByRole("button", { name: /Choose date:/ });
    await expect(dateButton).toHaveAttribute(
      "aria-label",
      `Choose date: ${previewLabel}`,
    );
    await expect(
      await canvas.findByText("No one-hour windows are available on this date."),
    ).toBeInTheDocument();

    const start = canvas.getByRole("button", { name: /Start/ });
    const end = canvas.getByRole("button", { name: /End/ });
    await expect(start).toHaveTextContent("08:00");
    await expect(end).toBeEnabled();

    await userEvent.click(end);
    await userEvent.click(await canvas.findByRole("option", { name: "08:15" }));
    await expect(end).toHaveTextContent("08:15");
  },
};

export const PreviewPrefillsStartTime: Story = {
  args: {
    initialAt: fromOfficeLocal(previewDate, "09:15", "Africa/Cairo").toISOString(),
    loadWindows: previewPrefillWindows,
  },
  play: async () => {
    const canvas = within(document.body);
    await expect(
      await canvas.findByText("No one-hour windows are available on this date."),
    ).toBeInTheDocument();
    const start = canvas.getByRole("button", { name: /Start/ });

    // 08:00 is the default first available time; the distinct preview time wins.
    await userEvent.click(start);
    await expect(canvas.getByRole("option", { name: "08:00" })).not.toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await userEvent.click(start);
    await expect(start).toHaveTextContent("09:15");
  },
};

export const EscapeReturnsFocusToBookButton: Story = {
  args: { open: false, loadWindows: noWindows },
  render: (args) => <PanelOpenedByBookButton {...args} />,
  play: async () => {
    const canvas = within(document.body);
    const bookButton = canvas.getByRole("button", { name: "Book Cairo" });
    await userEvent.click(bookButton);
    await canvas.findByRole("dialog", { name: "Cairo" });
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("dialog", { name: "Cairo" })).not.toBeInTheDocument();
    await expect(bookButton).toHaveFocus();
  },
};

export const QuarterHourBoundaryAvailability: Story = {
  args: {
    initialAt: fromOfficeLocal(previewDate, "08:00", "Africa/Cairo").toISOString(),
    loadWindows: partialQuarterHourAvailability,
  },
  play: async () => {
    const canvas = within(document.body);
    await expect(
      await canvas.findByText("No one-hour windows are available on this date."),
    ).toBeInTheDocument();

    const startButton = canvas.getByRole("button", { name: /Start/ });
    const endButton = canvas.getByRole("button", { name: /End/ });
    await expect(startButton).toHaveTextContent("08:00");
    await userEvent.click(startButton);
    await expect(canvas.getByRole("option", { name: "08:00" })).toBeEnabled();
    await expect(canvas.getByRole("option", { name: "08:15" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await userEvent.click(startButton);

    await userEvent.click(endButton);
    await expect(canvas.getByRole("option", { name: "08:15" })).toBeEnabled();
    await userEvent.click(canvas.getByRole("option", { name: "08:15" }));
    await expect(endButton).toHaveTextContent("08:15");
  },
};

export const OptionalTitleLength: Story = {
  args: { loadWindows: noWindows },
  play: async () => {
    const canvas = within(document.body);
    const titleInput = canvas.getByRole("textbox", {
      name: "Booking title (optional)",
    });
    await expect(titleInput).toHaveValue("");
    await userEvent.type(titleInput, "x".repeat(101));
    await expect(titleInput).toHaveValue("x".repeat(100));
  },
};

export const NoAvailability: Story = {
  args: { loadWindows: noWindows },
  play: async () => {
    const canvas = within(document.body);
    await expect(
      await canvas.findByText("No one-hour windows are available on this date."),
    ).toBeInTheDocument();
  },
};

export const LoadingAvailability: Story = {
  args: { loadWindows: loadingWindows },
  play: async () => {
    const canvas = within(document.body);
    await expect(await canvas.findByRole("status")).toHaveTextContent(
      "Loading available times",
    );
    await expect(canvas.getByRole("button", { name: /Start/ })).toHaveTextContent(/^\s*$/);
    await expect(
      canvas.queryByText("No one-hour windows are available on this date."),
    ).not.toBeInTheDocument();
    resolveLoadingWindows?.({ ok: true, windows: [], manualIntervals: [] });
    await expect(
      await canvas.findByText("No one-hour windows are available on this date."),
    ).toBeInTheDocument();
  },
};

export const LoadError: Story = {
  args: { loadWindows: failedLoad },
  play: async () => {
    const canvas = within(document.body);
    await expect(
      await canvas.findByRole("alert"),
    ).toHaveTextContent("Couldn't load available times.");
    await expect(canvas.getByRole("button", { name: /Start/ })).toHaveTextContent(/^\s*$/);
    await expect(
      canvas.queryByText("No one-hour windows are available on this date."),
    ).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Try again" })).toBeEnabled();
  },
};

export const MissingHolderSession: Story = {
  args: { holderName: null, loadWindows: noWindows },
  play: async () => {
    const canvas = within(document.body);
    await expect(canvas.getByRole("region", { name: "Booking holder" })).toHaveTextContent(
      "Current user unavailable",
    );
  },
};

export const DateChangeRefreshesAvailability: Story = {
  args: { loadWindows: dateChangeLoader },
  play: async () => {
    const canvas = within(document.body);
    const startingCalls = dateChangeLoader.mock.calls.length;
    const dateButton = canvas.getByRole("button", { name: /Choose date/ });
    const initialDateLabel = dateButton.getAttribute("aria-label");
    await userEvent.click(dateButton);
    await userEvent.keyboard("{ArrowRight}{Enter}");

    await canvas.findByRole("button", {
      name: (name) => name.startsWith("Choose date:") && name !== initialDateLabel,
    });
    await canvas.findByRole("group", { name: "Today's next open slots" });
    await expect(dateChangeLoader).toHaveBeenCalledTimes(startingCalls + 1);
    const calls = dateChangeLoader.mock.calls;
    await expect(calls.at(-1)?.[0].day).not.toBe(calls[0]?.[0].day);
  },
};
