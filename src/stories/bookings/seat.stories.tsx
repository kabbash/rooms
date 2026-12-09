import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { Seat } from "@/components/bookings/seat";

const meta = {
  title: "Bookings/Seat",
  component: Seat,
  tags: ["autodocs"],
  args: {
    number: 4,
    onSelect: fn(),
  },
  render: (args) => (
    <div role="radiogroup" aria-label="Silent Room seats">
      <Seat {...args} />
    </div>
  ),
} satisfies Meta<typeof Seat>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Free: Story = {
  args: { state: "free" },
};

export const Selected: Story = {
  args: { state: "selected" },
};

export const Taken: Story = {
  args: {
    state: "taken",
    holder: { name: "Rawda Mohamed" },
  },
};

export const Yours: Story = {
  args: {
    state: "yours",
    holder: { name: "Alex Kamel" },
  },
};
