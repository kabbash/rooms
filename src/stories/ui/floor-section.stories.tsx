import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { OfficeTimezoneProvider } from "@/components/providers/office-timezone-provider";
import { FloorSection } from "../../components/rooms/floor-section";

const meta = {
  title: "Rooms/FloorSection",
  component: FloorSection,
  tags: ["autodocs"],
  render: (args) => (
    <OfficeTimezoneProvider timezone={args.timezone}>
      <FloorSection {...args} />
    </OfficeTimezoneProvider>
  ),
} satisfies Meta<typeof FloorSection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    timezone: "Africa/Cairo",
    floor: {
      floorNumber: 2,
      rooms: [
        {
          id: "room-1",
          code: "Maadi Office-2-1",
          displayName: "Cairo",
          capacityLabel: "Up to 9 people",
          bookingType: "WHOLE_ROOM",
          equipment: [],
          status: "AVAILABLE",
          freeUntil: null,
          currentBooking: [],
          seats: null,
          seatAvailability: [],
        },
        {
          id: "room-2",
          code: "Maadi Office-2-2",
          displayName: "Sanaa",
          capacityLabel: "Up to 5 people",
          bookingType: "WHOLE_ROOM",
          equipment: [],
          status: "AVAILABLE",
          freeUntil: null,
          currentBooking: [],
          seats: null,
          seatAvailability: [],
        },
      ],
    },
  },
};

const ordinaryRoom = {
  id: "ordinary-room",
  code: "Maadi Office-2-1",
  displayName: "Cairo",
  capacityLabel: "Up to 9 people",
  bookingType: "WHOLE_ROOM" as const,
  equipment: [],
  seatAvailability: [],
};

export const LiveAvailabilityStatuses: Story = {
  args: {
    onBookRoom: fn(),
    timezone: "Africa/Cairo",
    floor: {
      floorNumber: 2,
      rooms: [
        {
          ...ordinaryRoom,
          id: "free-until-room",
          displayName: "Free until room",
          status: "AVAILABLE" as const,
          freeUntil: new Date("2026-12-10T12:30:00.000Z"),
          currentBooking: [],
          seats: null,
          seatAvailability: [],
        },
        {
          ...ordinaryRoom,
          id: "free-all-day-room",
          displayName: "Free all day room",
          status: "AVAILABLE" as const,
          freeUntil: null,
          currentBooking: [],
          seats: null,
        },
        {
          ...ordinaryRoom,
          id: "booked-room",
          displayName: "Booked room",
          status: "BOOKED" as const,
          freeUntil: null,
          currentBooking: [
            {
              holderName: "Samira Hassan",
              holderPhotoUrl: null,
              startsAt: new Date("2026-12-10T12:30:00.000Z"),
              endsAt: new Date("2026-12-10T13:30:00.000Z"),
            },
          ],
          seats: null,
          seatAvailability: [],
        },
        {
          ...ordinaryRoom,
          id: "yours-room",
          displayName: "Your room",
          status: "YOURS" as const,
          freeUntil: null,
          currentBooking: [
            {
              holderName: "Alex Kamel",
              holderPhotoUrl: null,
              startsAt: new Date("2026-12-10T12:30:00.000Z"),
              endsAt: new Date("2026-12-10T13:30:00.000Z"),
            },
          ],
          seats: null,
          seatAvailability: [],
        },
        {
          ...ordinaryRoom,
          id: "silent-room",
          displayName: "Silent Room",
          bookingType: "SEAT_LEVEL" as const,
          status: "AVAILABLE" as const,
          freeUntil: null,
          currentBooking: [],
          seats: { available: 1, total: 2 },
          seatAvailability: [
            { id: "seat-1", number: 1, state: "free" },
            {
              id: "seat-2",
              number: 2,
              state: "taken",
              holder: { name: "Rawda Mohamed" },
            },
          ],
        },
        {
          ...ordinaryRoom,
          id: "silent-box",
          code: "Silent Box 1",
          displayName: "Silent Box 1",
          capacityLabel: "1 person",
          bookingType: "SINGLE_OCCUPANT" as const,
          status: "AVAILABLE" as const,
          freeUntil: new Date("2026-12-10T11:00:00.000Z"),
          currentBooking: [],
          seats: null,
          seatAvailability: [],
        },
        {
          ...ordinaryRoom,
          id: "booked-without-booking-details-room",
          displayName: "Booked without details",
          status: "BOOKED" as const,
          freeUntil: null,
          currentBooking: [],
          seats: null,
          seatAvailability: [],
        },
      ],
    },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Free until 14:30")).toBeInTheDocument();
    await expect(canvas.getAllByText("Free all day")).toHaveLength(1);
    await expect(canvas.getByText("Free at 15:30")).toBeInTheDocument();
    await expect(canvas.getByText("You")).toBeInTheDocument();
    await expect(canvas.queryByText(/Yours until/)).not.toBeInTheDocument();
    await expect(canvas.getAllByText("Booked")).toHaveLength(2);
    await expect(canvas.getByText("Your booking")).toBeInTheDocument();
    await expect(
      canvas.getByRole("button", { name: "Pick a seat in Silent Room" }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole("button", { name: "Book Free until room" }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole("button", { name: "Book Free all day room" }),
    ).toBeInTheDocument();
    const silentBoxBookButton = canvas.getByRole("button", {
      name: "Book Silent Box 1",
    });
    await expect(silentBoxBookButton).toBeDisabled();
    const bookedRoomWithoutDetails = canvas
      .getByText("Booked without details")
      .closest("article");
    await expect(bookedRoomWithoutDetails).not.toHaveTextContent("Free at");

    await userEvent.click(canvas.getByRole("button", { name: "Book Free until room" }));
    await expect(args.onBookRoom).toHaveBeenCalledWith(
      expect.objectContaining({ id: "free-until-room" }),
      2,
    );
    await userEvent.click(canvas.getByRole("button", { name: "Pick a seat in Silent Room" }));
    await expect(within(document.body).findByRole("dialog")).resolves.toBeInTheDocument();
  },
};
