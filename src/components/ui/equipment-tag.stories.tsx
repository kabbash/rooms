import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { EquipmentTag } from "./equipment-tag";

const meta = {
  title: "UI/EquipmentTag",
  component: EquipmentTag,
  tags: ["autodocs"],
  parameters: { layout: "centered" },
} satisfies Meta<typeof EquipmentTag>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MonitorEquipment: Story = {
  args: { iconKey: "monitor", label: "Monitor" },
};

export const HDMIEquipment: Story = {
  args: { iconKey: "plug", label: "HDMI" },
};

export const MouseAndKeyboardEquipment: Story = {
  args: { iconKey: "keyboard", label: "Mouse and Keyboard" },
};

export const WhiteboardEquipment: Story = {
  args: { iconKey: "presentation", label: "Whiteboard" },
};

export const UnknownEquipment: Story = {
  args: { iconKey: "unknown", label: "Unknown Equipment" },
};
