import type { ComponentProps } from "react";
import { useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { RoomCard } from "../../components/rooms/room-card";

const meta = {
  title: "Rooms/RoomCard",
  component: RoomCard,
  tags: ["autodocs"],
} satisfies Meta<typeof RoomCard>;

export default meta;

type Story = StoryObj<typeof meta>;

const cairoRoom = {
  id: "room-1",
  code: "Maadi Office-2-1",
  displayName: "Cairo",
  capacityLabel: "Up to 9 people",
  bookingType: "WHOLE_ROOM" as const,
  equipment: [
    { name: "Monitor", iconKey: "monitor" },
    { name: "HDMI", iconKey: "plug" },
    { name: "Whiteboard", iconKey: "presentation" },
  ],
  status: "AVAILABLE" as const,
  freeUntil: null,
  currentBooking: [],
  seats: null,
  seatAvailability: [],
};

const bookedInfo = {
  holder: "Saria AlAbbar",
  avatarName: "Saria AlAbbar",
  date: "Thu, 10 Dec",
  timeRange: "12:30 – 14:00",
  duration: "1h 30m",
  until: "14:00",
};

export const Available: Story = {
  args: {
    room: cairoRoom,
    state: "available",
    floor: 2,
    freeUntil: "14:00",
    onBook: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("article"));
    await expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(canvas.getByRole("button", { name: "Book Cairo" }));
    await expect(args.onBook).toHaveBeenCalledOnce();
    await expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument();
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Monitor")).toBeInTheDocument();
    await expect(canvas.getByText("HDMI")).toBeInTheDocument();
    await expect(canvas.getByText("Whiteboard")).toBeInTheDocument();
    const card = canvas.getByRole("article");
    const tags = ["Monitor", "HDMI", "Whiteboard"].map((label) =>
      canvas.getByText(label),
    );
    await expect(
      tags[0]!.compareDocumentPosition(tags[1]!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await expect(
      tags[1]!.compareDocumentPosition(tags[2]!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
  },
};

export const Booked: Story = {
  args: {
    room: cairoRoom,
    state: "booked",
    floor: 2,
    booking: bookedInfo,
    nextFreeAt: "14:00",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole("button", {
      name: "Booked by Saria AlAbbar until 14:00",
    });

    await expect(canvas.getByText("Saria AlAbbar")).toBeInTheDocument();
    await expect(canvas.getByText("SA", { exact: true })).toBeInTheDocument();
    const holderName = canvas.getByText("Saria AlAbbar");
    const timeAndDuration = canvas.getByText(/1h 30m/);
    const availability = canvas.getByText("Free at 14:00");
    const initials = canvas.getByText("SA", { exact: true });
    const nameStyle = getComputedStyle(holderName);
    const timeStyle = getComputedStyle(timeAndDuration);
    const availabilityStyle = getComputedStyle(availability);

    await expect(nameStyle.fontFamily.toLowerCase()).toContain("roboto");
    await expect(nameStyle.fontSize).toBe("14px");
    await expect(nameStyle.fontWeight).toBe("500");
    await expect(nameStyle.lineHeight).toBe("20px");
    await expect(nameStyle.color).toBe("rgb(17, 24, 39)");
    await expect(timeStyle.fontFamily.toLowerCase()).toContain("roboto");
    await expect(timeStyle.fontSize).toBe("12px");
    await expect(timeStyle.fontWeight).toBe("500");
    await expect(timeStyle.lineHeight).toBe("16px");
    await expect(timeStyle.color).toBe("rgb(75, 85, 99)");
    await expect(availabilityStyle.fontFamily.toLowerCase()).toContain("roboto");
    await expect(availabilityStyle.fontSize).toBe("12px");
    await expect(availabilityStyle.fontWeight).toBe("500");
    await expect(availabilityStyle.lineHeight).toBe("16px");
    await expect(availabilityStyle.color).toBe("rgb(107, 114, 128)");
    await expect(getComputedStyle(initials).color).toBe("rgb(31, 107, 85)");
    await expect(canvas.getByText("12:30 – 14:00 · 1h 30m")).toBeInTheDocument();
    await expect(canvas.getByText("Free at 14:00")).toBeInTheDocument();

    await userEvent.click(canvas.getByText("Saria AlAbbar"));
    await userEvent.click(canvas.getByText("12:30 – 14:00 · 1h 30m"));
    await userEvent.click(canvas.getByText("Free at 14:00"));
    await userEvent.click(canvas.getByRole("article"));
    await expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(trigger);
    const dialog = within(document.body).getByRole("dialog", {
      name: "Booking details",
    });
    await expect(within(dialog).getByText("Saria AlAbbar")).toBeInTheDocument();
    await expect(within(dialog).getByText("Cairo")).toBeInTheDocument();
    await expect(within(dialog).getByText("Thu, 10 Dec")).toBeInTheDocument();
    await expect(within(dialog).getByText("12:30 – 14:00")).toBeInTheDocument();
    await expect(within(dialog).getByText("1h 30m")).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument();
  },
};

export const BookedWithPhoto: Story = {
  args: {
    room: cairoRoom,
    state: "booked",
    floor: 2,
    booking: { ...bookedInfo, photoUrl: "https://i.pravatar.cc/150?img=47" },
    nextFreeAt: "14:00",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("button", { name: "Booked by Saria AlAbbar until 14:00" }),
    ).toBeInTheDocument();
    await expect(canvas.getByRole("img", { name: "Saria AlAbbar" })).toBeInTheDocument();
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Monitor")).toBeInTheDocument();
    await expect(canvas.getByText("HDMI")).toBeInTheDocument();
    await expect(canvas.getByText("Whiteboard")).toBeInTheDocument();
  },
};

export const YourBooking: Story = {
  args: {
    room: cairoRoom,
    state: "yours",
    floor: 2,
    booking: {
      holder: "You",
      avatarName: "Alex Kamel",
      date: "Thu, 10 Dec",
      timeRange: "13:00 – 14:00",
      duration: "1h",
      until: "14:00",
    },
    onCancel: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole("button", { name: "Booked by you until 14:00" });
    await expect(canvas.getByText("You")).toBeInTheDocument();
    await expect(canvas.getByText("AK", { exact: true })).toBeInTheDocument();
    await expect(canvas.queryByText(/Free at|Yours until/)).not.toBeInTheDocument();

    await userEvent.click(canvas.getByText("You"));
    await userEvent.click(canvas.getByText("13:00 – 14:00 · 1h"));
    await userEvent.click(canvas.getByRole("article"));
    await expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(canvas.getByRole("button", { name: "Cancel booking for Cairo" }));
    await expect(args.onCancel).toHaveBeenCalledOnce();
    await expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(trigger);
    const dialog = within(document.body).getByRole("dialog", { name: "Booking details" });
    await expect(within(dialog).getByText("Alex Kamel")).toBeInTheDocument();
    await expect(within(dialog).getByText("13:00 – 14:00")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
  },
};

export const KeyboardAccessible: Story = {
  args: {
    room: cairoRoom,
    state: "booked",
    floor: 2,
    booking: bookedInfo,
    nextFreeAt: "14:00",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole("button", {
      name: "Booked by Saria AlAbbar until 14:00",
    });

    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(within(document.body).getByRole("dialog", { name: "Booking details" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());

    await userEvent.keyboard(" ");
    await expect(within(document.body).getByRole("dialog", { name: "Booking details" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

export const MobileSheet: Story = {
  args: {
    room: cairoRoom,
    state: "booked",
    floor: 2,
    booking: bookedInfo,
    nextFreeAt: "14:00",
  },
  parameters: { viewport: { defaultViewport: "mobile" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(window.innerWidth).toBe(390);
    const trigger = canvas.getByRole("button", { name: "Booked by Saria AlAbbar until 14:00" });
    await userEvent.click(trigger);
    const dialog = within(document.body).getByRole("dialog", { name: "Booking details" });
    await expect(getComputedStyle(dialog).bottom).toBe("0px");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

export const DesktopPopover: Story = {
  args: {
    room: cairoRoom,
    state: "booked",
    floor: 2,
    booking: bookedInfo,
    nextFreeAt: "14:00",
  },
  parameters: { viewport: { defaultViewport: "desktop" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(window.innerWidth).toBe(1440);
    await userEvent.click(canvas.getByRole("button", { name: "Booked by Saria AlAbbar until 14:00" }));
    const dialog = within(document.body).getByRole("dialog", { name: "Booking details" });
    const popover = dialog.closest('[data-trigger="DialogTrigger"]');
    await expect(popover).toBeInTheDocument();
    await expect(popover).toHaveAttribute("data-placement", "bottom");
    await userEvent.keyboard("{Escape}");
  },
};

function RefreshPersistenceCard(args: ComponentProps<typeof RoomCard>) {
  const [refreshed, setRefreshed] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => setRefreshed(true), 750);
    return () => window.clearTimeout(timeout);
  }, []);

  const booking = args.booking
    ? {
        ...args.booking,
        date: refreshed ? "Fri, 11 Dec" : args.booking.date,
        timeRange: refreshed ? "13:00 – 14:30" : args.booking.timeRange,
      }
    : undefined;

  return <RoomCard {...args} booking={booking} />;
}

export const RefreshPersistence: Story = {
  args: {
    room: cairoRoom,
    state: "booked",
    floor: 2,
    booking: bookedInfo,
    nextFreeAt: "14:00",
  },
  render: (args) => <RefreshPersistenceCard {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Booked by Saria AlAbbar until 14:00" }));
    const dialog = within(document.body).getByRole("dialog", { name: "Booking details" });
    await expect(within(dialog).getByText("Thu, 10 Dec")).toBeInTheDocument();
    await waitFor(() => {
      expect(within(document.body).getByRole("dialog", { name: "Booking details" })).toBeInTheDocument();
      expect(within(dialog).getByText("Fri, 11 Dec")).toBeInTheDocument();
      expect(within(dialog).getByText("13:00 – 14:30")).toBeInTheDocument();
    });
    await userEvent.keyboard("{Escape}");
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Monitor")).toBeInTheDocument();
    await expect(canvas.getByText("HDMI")).toBeInTheDocument();
    await expect(canvas.getByText("Whiteboard")).toBeInTheDocument();
  },
};

const responsiveEquipment = [
  { name: "Monitor", iconKey: "monitor" },
  { name: "HDMI", iconKey: "plug" },
  { name: "Mouse and Keyboard", iconKey: "keyboard" },
  { name: "Whiteboard", iconKey: "presentation" },
];

export const EquipmentTagsMobile: Story = {
  args: {
    room: { ...cairoRoom, equipment: responsiveEquipment },
    state: "available",
    floor: 2,
  },
  parameters: { viewport: { defaultViewport: "mobile" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const card = canvas.getByRole("article");
    const firstTag = canvas.getByText("Monitor");
    const tagRow = firstTag.parentElement;
    if (!tagRow) throw new Error("Equipment tags must be grouped in a row.");

    await expect(window.innerWidth).toBe(390);
    await expect(window.getComputedStyle(tagRow).flexWrap).toBe("wrap");
    await expect(tagRow.scrollWidth).toBeLessThanOrEqual(tagRow.clientWidth);
    await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
    for (const item of responsiveEquipment) {
      await expect(canvas.getByText(item.name)).toBeInTheDocument();
    }
  },
};

export const EquipmentTagsDesktop: Story = {
  args: {
    room: { ...cairoRoom, equipment: responsiveEquipment },
    state: "available",
    floor: 2,
  },
  parameters: { viewport: { defaultViewport: "desktop" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const card = canvas.getByRole("article");
    const firstTag = canvas.getByText("Monitor");
    const tagRow = firstTag.parentElement;
    if (!tagRow) throw new Error("Equipment tags must be grouped in a row.");

    await expect(window.innerWidth).toBe(1440);
    await expect(window.getComputedStyle(tagRow).flexWrap).toBe("wrap");
    await expect(tagRow.scrollWidth).toBeLessThanOrEqual(tagRow.clientWidth);
    await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
    for (const item of responsiveEquipment) {
      await expect(canvas.getByText(item.name)).toBeInTheDocument();
    }
  },
};

export const EmptyEquipment: Story = {
  args: {
    room: { ...cairoRoom, equipment: [] },
    state: "available",
    floor: 2,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText("Monitor")).not.toBeInTheDocument();
    await expect(canvas.queryByText("HDMI")).not.toBeInTheDocument();
    await expect(canvas.queryByText("Whiteboard")).not.toBeInTheDocument();
    await expect(canvas.getByText("Free all day")).toBeInTheDocument();
  },
};

export const UnknownEquipmentIcon: Story = {
  args: {
    room: {
      ...cairoRoom,
      equipment: [{ name: "Unknown icon fallback", iconKey: "not-a-real-icon" }],
    },
    state: "available",
    floor: 2,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const label = canvas.getByText("Unknown icon fallback");
    const icon = label.querySelector("svg");
    if (!icon) throw new Error("Unknown equipment must render its fallback icon.");
    await expect(label).toBeInTheDocument();
    await expect(icon?.tagName.toLowerCase()).toBe("svg");
    await expect(icon).toHaveAttribute("aria-hidden", "true");
    await expect(icon).toHaveClass("lucide-layout-grid");
  },
};

export const SilentBox: Story = {
  args: {
    room: {
      id: "room-3",
      code: "Silent Box 1",
      displayName: "Silent Box 1",
      capacityLabel: "1 person",
      bookingType: "SINGLE_OCCUPANT" as const,
      equipment: [],
      status: "AVAILABLE" as const,
      freeUntil: null,
      currentBooking: [],
      seats: null,
      seatAvailability: [],
    },
    state: "available",
    floor: 2,
    icon: "seat",
    freeUntil: "14:00",
  },
};

export const LongName: Story = {
  args: {
    room: { ...cairoRoom, displayName: "Cairo Meeting Room - Long Name Example" },
    state: "available",
    floor: 2,
    freeUntil: "14:00",
  },
};
