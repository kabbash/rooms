"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Button as AriaButton,
  Dialog,
  DialogTrigger,
  Popover,
} from "react-aria-components";
import { Avatar } from "@/components/ui/avatar";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

type HolderDetailsProps = {
  holderName: string;
  photoUrl?: string;
  roomName: string;
  date: string;
  timeRange: string;
  duration: string;
  bookedByYou: boolean;
  until: string;
};

export function HolderDetails({
  holderName,
  photoUrl,
  roomName,
  date,
  timeRange,
  duration,
  bookedByYou,
  until,
}: HolderDetailsProps) {
  const [isDesktop, setIsDesktop] = useState(false);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const detailsId = useId();
  const accessibleName = bookedByYou
    ? `Booked by you until ${until}`
    : `Booked by ${holderName} until ${until}`;

  useEffect(() => {
    const media = window.matchMedia("(min-width: 640px)");
    const updateBreakpoint = () => setIsDesktop(media.matches);
    updateBreakpoint();
    media.addEventListener("change", updateBreakpoint);
    return () => media.removeEventListener("change", updateBreakpoint);
  }, []);

  const avatar = (
    <Avatar
      name={holderName}
      src={photoUrl}
      size={32}
      className="border-2 border-surface bg-brand-subtle text-fg-brand"
    />
  );

  const details = (
    <>
      <div className="flex items-center gap-3">
        <Avatar
          name={holderName}
          src={photoUrl}
          size={40}
          className="border-2 border-surface bg-brand-subtle text-fg-brand"
        />
        <p className="font-sans text-label-md font-medium text-fg">
          {" "}
          {holderName}
        </p>
      </div>
      <dl className="mt-4 space-y-2">
        <Detail label="Room" value={roomName} />
        <Detail label="Date" value={date} />
        <Detail label="Time" value={timeRange} />
        <Detail label="Duration" value={duration} />
      </dl>
    </>
  );

  if (isDesktop) {
    return (
      <DialogTrigger isOpen={open} onOpenChange={setOpen}>
        <AriaButton
          ref={triggerRef}
          aria-label={accessibleName}
          className="inline-flex rounded-full focus-visible:focus-ring"
        >
          {avatar}
        </AriaButton>
        <Popover
          placement="bottom start"
          offset={8}
          className="z-50 w-80 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] p-4 shadow-lg"
        >
          <Dialog
            id={detailsId}
            aria-label="Booking details"
            className="outline-none"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-sans text-label-md font-medium text-fg">
                Booking details
              </h2>
              <AriaButton
                slot="close"
                className="rounded-sm px-2 py-1 font-sans text-label-sm text-fg-secondary focus-visible:focus-ring"
              >
                Close
              </AriaButton>
            </div>
            {details}
          </Dialog>
        </Popover>
      </DialogTrigger>
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={accessibleName}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={detailsId}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex rounded-full focus-visible:focus-ring"
      >
        {avatar}
      </button>

      <Sheet open={!isDesktop && open} onOpenChange={setOpen}>
        <SheetContent
          id={detailsId}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            triggerRef.current?.focus();
          }}
        >
          <SheetHeader>
            <SheetTitle className="text-h2 text-fg">Booking details</SheetTitle>
            <SheetDescription className="text-body-sm text-fg-secondary">
              {roomName}
            </SheetDescription>
          </SheetHeader>
          <SheetBody className="py-6">{details}</SheetBody>
        </SheetContent>
      </Sheet>
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="font-sans text-label-sm font-medium text-fg-secondary">
        {label}
      </dt>
      <dd className="text-right font-sans text-label-sm text-fg">{value}</dd>
    </div>
  );
}
