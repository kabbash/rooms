import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { SilentRoomCard } from "@/components/rooms/silent-room-card";
import { OfficeTimezoneProvider } from "@/components/providers/office-timezone-provider";
import type { SeatAvailabilityDto } from "@/domain/bookings/bookings.types";

const room = {
  id: "silent-room-1",
  code: "Maadi Office-2",
  displayName: "Silent Room",
  capacityLabel: "10 seats",
  bookingType: "SEAT_LEVEL" as const,
  equipment: [],
  status: "AVAILABLE" as const,
  freeUntil: null,
  currentBooking: [],
  seats: { available: 6, total: 10 },
  seatAvailability: [],
};

const fewSeats: SeatAvailabilityDto[] = [
  { id: "seat-1", number: 1, state: "free" },
  {
    id: "seat-2",
    number: 2,
    state: "taken",
    holder: { name: "Rawda Mohamed" },
  },
  { id: "seat-3", number: 3, state: "free" },
  {
    id: "seat-4",
    number: 4,
    state: "taken",
    holder: { name: "Saria AlAbbar" },
  },
  { id: "seat-5", number: 5, state: "taken", holder: { name: "Amir Salah" } },
  { id: "seat-6", number: 6, state: "free" },
  { id: "seat-7", number: 7, state: "taken", holder: { name: "Omar Nabil" } },
  { id: "seat-8", number: 8, state: "free" },
  { id: "seat-9", number: 9, state: "taken", holder: { name: "Mona Adel" } },
  {
    id: "seat-10",
    number: 10,
    state: "taken",
    holder: { name: "Youssef Samir" },
  },
];

const emptyRoom: SeatAvailabilityDto[] = Array.from(
  { length: 10 },
  (_, index) => ({
    id: `seat-${index + 1}`,
    number: index + 1,
    state: "free" as const,
  }),
);

const fullRoom: SeatAvailabilityDto[] = fewSeats.map((seat) =>
  seat.state === "free"
    ? {
        id: seat.id,
        number: seat.number,
        state: "taken" as const,
        holder: { name: `Employee ${seat.number}` },
      }
    : seat,
);

const photoSeats: SeatAvailabilityDto[] = fewSeats.map((seat) =>
  seat.state === "taken"
    ? {
        ...seat,
        holder: {
          ...seat.holder,
          photoUrl: "https://i.pravatar.cc/150?img=47",
        },
      }
    : seat,
);

const meta = {
  title: "Rooms/SilentRoomCard",
  component: SilentRoomCard,
  tags: ["autodocs"],
  args: {
    room,
    seats: fewSeats,
    onPickSeat: fn(),
  },
  render: (args) => (
    <OfficeTimezoneProvider timezone="Africa/Cairo">
      <SilentRoomCard {...args} />
    </OfficeTimezoneProvider>
  ),
} satisfies Meta<typeof SilentRoomCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FewSeats: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const card = canvas.getByRole("article");
    const header = card.children[0] as HTMLElement;
    const availability = canvas.getByRole("img", {
      name: "Seat availability: 4 free, 6 occupied",
    });
    const divider = card.children[2] as HTMLElement;
    const action = canvas.getByRole("button", {
      name: "Pick a seat in Silent Room",
    });
    const footer = card.children[3] as HTMLElement;
    const bookBySeat = canvas.getByText("Book by seat");
    await expect(canvas.getByText("4 of 10 seats free")).toBeInTheDocument();
    await expect(
      canvas.getByText("Maadi Office-2 · 10 seats"),
    ).toBeInTheDocument();
    await expect(canvas.queryByText(/\+\d+ here/)).not.toBeInTheDocument();
    await expect(
      canvas.queryByRole("img", { name: "Rawda Mohamed" }),
    ).not.toBeInTheDocument();
    await expect(availability.children).toHaveLength(10);

    const cardStyles = window.getComputedStyle(card);
    await expect(card.getBoundingClientRect().width).toBe(340);
    await expect(cardStyles.padding).toBe("20px");
    await expect(cardStyles.gap).toBe("16px");
    await expect(cardStyles.borderRadius).toBe("16px");
    await expect(cardStyles.borderTopWidth).toBe("1px");

    const iconContainer = header.querySelector<HTMLElement>(".size-11");
    if (!iconContainer)
      throw new Error("The Silent Room icon container must render.");
    await expect(iconContainer.getBoundingClientRect().width).toBe(44);
    await expect(iconContainer.getBoundingClientRect().height).toBe(44);

    await expect(
      window.getComputedStyle(availability.children[0] as Element).height,
    ).toBe("8px");
    for (const segment of Array.from(availability.children).slice(0, 6)) {
      await expect(window.getComputedStyle(segment).backgroundColor).toBe(
        "rgb(212, 211, 205)",
      );
    }
    for (const segment of Array.from(availability.children).slice(6)) {
      await expect(window.getComputedStyle(segment).backgroundColor).toBe(
        "rgb(54, 131, 109)",
      );
    }
    await expect(window.getComputedStyle(divider).height).toBe("1px");
    await expect(window.getComputedStyle(action).color).toBe(
      "rgb(255, 255, 255)",
    );
    await expect(window.getComputedStyle(action).boxShadow).toContain(
      "69, 153, 130",
    );
    await expect(bookBySeat.getBoundingClientRect().left).toBeLessThan(
      action.getBoundingClientRect().left,
    );
    const bookBySeatIcon = footer.querySelector<SVGElement>("svg");
    if (!bookBySeatIcon)
      throw new Error("The Book by seat clock icon must render.");
    await expect(bookBySeatIcon.getAttribute("width")).toBe("16");
    await expect(bookBySeatIcon.getAttribute("height")).toBe("16");
    await expect(bookBySeatIcon.getAttribute("stroke-width")).toBe("3");
    await expect(window.getComputedStyle(bookBySeatIcon).color).toBe(
      "rgb(75, 85, 99)",
    );

    await userEvent.click(action);
    await expect(args.onPickSeat).toHaveBeenCalledOnce();
    await expect(
      within(document.body).getByRole("dialog", { name: "Silent Room" }),
    ).toBeInTheDocument();
    await expect(
      within(document.body).getByRole("radio", {
        name: "Seat 2, taken by Rawda Mohamed",
      }),
    ).toBeInTheDocument();
  },
};

export const EmptyRoom: Story = {
  args: { seats: emptyRoom },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("10 of 10 seats free")).toBeInTheDocument();
    await expect(canvas.queryByText(/here$/)).not.toBeInTheDocument();
  },
};

export const FullRoom: Story = {
  args: { seats: fullRoom },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("0 of 10 seats free")).toBeInTheDocument();
    await expect(
      canvas.getByRole("img", {
        name: "Seat availability: 0 free, 10 occupied",
      }),
    ).toHaveAttribute("aria-label", "Seat availability: 0 free, 10 occupied");
  },
};

export const ProfilePhotos: Story = {
  args: { seats: photoSeats },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.queryByRole("img", { name: /Rawda|Saria|Amir/ }),
    ).not.toBeInTheDocument();
    await userEvent.click(
      canvas.getByRole("button", { name: "Pick a seat in Silent Room" }),
    );
    const dialog = within(document.body).getByRole("dialog", {
      name: "Silent Room",
    });
    await expect(
      within(dialog).getByRole("radio", {
        name: "Seat 2, taken by Rawda Mohamed",
      }),
    ).toBeInTheDocument();
    await expect(
      within(dialog).getByRole("img", { name: "Rawda Mohamed" }),
    ).toBeInTheDocument();
  },
};

export const Mobile390: Story = {
  parameters: { viewport: { defaultViewport: "mobile" } },
  play: async ({ canvasElement }) => {
    await expect(window.innerWidth).toBe(390);
    const card = within(canvasElement).getByRole("article");
    await expect(card.getBoundingClientRect().width).toBeLessThanOrEqual(340);
    await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
  },
};

export const RoomEquipmentExcluded: Story = {
  args: {
    room: {
      ...room,
      equipment: [
        { name: "Monitor", iconKey: "monitor" },
        { name: "HDMI", iconKey: "plug" },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText("Monitor")).not.toBeInTheDocument();
    await expect(canvas.queryByText("HDMI")).not.toBeInTheDocument();
    await expect(canvas.getByText("4 of 10 seats free")).toBeInTheDocument();
  },
};
