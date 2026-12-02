import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

type EquipmentTagProps = {
  iconKey: string;
  label: string;
};

const equipmentIconMap: Record<string, IconName> = {
  monitor: "monitor",
  plug: "plug",
  keyboard: "keyboard",
  presentation: "presentation",
};

export function EquipmentTag({ iconKey, label }: EquipmentTagProps) {
  const iconName = equipmentIconMap[iconKey] ?? "layout-grid";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-[6px] rounded-sm border border-line bg-subtle px-3 py-1 text-label-sm font-sans text-fg-secondary",
      )}
    >
      <Icon name={iconName} size={14} strokeWidth={2.5} />
      {label}
    </span>
  );
}
