"use client";

import { useState } from "react";
import { BookingRow } from "@/components/bookings/booking-row";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Toast,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastProvider,
  ToastSuccessIcon,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast";
import { cancelBookingAction } from "@/domain/bookings/actions/cancel-booking-action";
import { endBookingNowAction } from "@/domain/bookings/actions/end-booking-now-action";
import { previewEndBookingAction } from "@/domain/bookings/actions/preview-end-booking-action";
import { formatOfficeTime } from "@/lib/time";
import type { BookingRowProps } from "./booking-row";

type Props = Omit<BookingRowProps, "onCancel" | "cancelTriggerId"> & {
  bookingId: string;
  officeTimezone: string;
};

export function BookingRowWithActions({
  bookingId,
  officeTimezone,
  ...rowProps
}: Props) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [endsAt, setEndsAt] = useState<string | null>(null);
  const [toastOpen, setToastOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastSuccess, setToastSuccess] = useState(false);

  const isInProgress = rowProps.state === "in-progress";

  const formattedEndTime = endsAt
    ? formatOfficeTime(new Date(endsAt), officeTimezone)
    : null;

  async function handleOpen() {
    setOpen(true);
    setPreviewError(null);
    setEndsAt(null);

    if (!isInProgress) return;

    setPreviewLoading(true);

    try {
      const result = await previewEndBookingAction(bookingId);

      if (result.ok) {
        setEndsAt(result.endsAt);
      } else {
        setPreviewError(result.error);
      }
    } catch {
      setPreviewError("Couldn't load the new end time. Please try again.");
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleConfirm() {
    setSaving(true);

    try {
      const result = isInProgress
        ? await endBookingNowAction(bookingId)
        : await cancelBookingAction(bookingId);

      setOpen(false);
      setToastSuccess(result.ok);

      setToastMessage(
        result.ok
          ? isInProgress
            ? `Booking ended at ${formattedEndTime}.`
            : "Booking cancelled"
          : result.error,
      );

      setToastOpen(true);
    } catch {
      setOpen(false);
      setToastSuccess(false);
      setToastMessage("Something went wrong. Please try again.");
      setToastOpen(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ToastProvider swipeDirection="right">
      <AlertDialog open={open} onOpenChange={setOpen}>
        <BookingRow
          {...rowProps}
          onCancel={handleOpen}
          cancelTriggerId={bookingId}
        />

        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            document
              .querySelector<HTMLButtonElement>(
                `[data-booking-cancel-trigger="${bookingId}"]`,
              )
              ?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isInProgress ? "End booking now?" : "Cancel booking?"}
            </AlertDialogTitle>

            <AlertDialogDescription>
              {isInProgress
                ? previewLoading
                  ? "Calculating the new end time..."
                  : previewError
                    ? previewError
                    : formattedEndTime
                      ? `End your booking for ${rowProps.location} at ${formattedEndTime}?`
                      : "The booking cannot be ended early."
                : `Cancel your booking for ${rowProps.room} (${rowProps.location}), ${rowProps.date}, ${rowProps.time}?`}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={saving}
              className="rounded-md border border-line bg-surface px-3 py-2 text-label-md hover:bg-subtle"
            >
              Keep booking
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={
                saving ||
                (isInProgress && (previewLoading || !endsAt || !!previewError))
              }
              onClick={handleConfirm}
              className="rounded-md border border-line-danger bg-danger-subtle px-3 py-2 text-label-md text-fg-danger hover:[border-color:var(--color-text-danger)] disabled:pointer-events-none disabled:opacity-50"
            >
              {isInProgress
                ? formattedEndTime
                  ? `End at ${formattedEndTime}`
                  : "End now"
                : "Cancel booking"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Toast
        open={toastOpen}
        onOpenChange={setToastOpen}
        duration={5000}
        role="status"
        aria-live="polite"
      >
        <ToastContent>
          {toastSuccess && <ToastSuccessIcon />}

          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <ToastTitle>
              {toastSuccess ? "Success" : "Unable to complete"}
            </ToastTitle>
            <ToastDescription>{toastMessage}</ToastDescription>
          </div>

          <ToastClose aria-label="Close notification" />
        </ToastContent>
      </Toast>

      <ToastViewport />
    </ToastProvider>
  );
}
