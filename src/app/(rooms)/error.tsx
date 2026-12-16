"use client";

import { Button } from "@/components/ui/button";

type RoomsErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function RoomsError({ reset }: RoomsErrorProps) {
  return (
    <div className="flex flex-col items-start gap-3 py-8">
      <h2 className="text-h2"> We couldn&apos;t load the rooms</h2>
      <p className="text-body-sm text-fg-secondary">
        Check your connection and try again.
      </p>
      <Button size="sm" variant="primary" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
