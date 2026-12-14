const SKELETON_CARDS = Array.from({ length: 6 });

function SkeletonCard() {
  return (
    <div
      aria-hidden="true"
      className="flex w-full max-w-[340px] flex-col items-start gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] p-[var(--spacing-lg)] shadow-[0_1px_3px_0_rgba(18,23,38,0.06)]"
    >
      <div className="flex items-center gap-3 self-stretch">
        <div className="size-10 shrink-0 rounded-md bg-muted" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-4 w-3/4 rounded bg-muted" />
          <div className="h-3 w-1/2 rounded bg-muted" />
        </div>
        <div className="h-5 w-16 rounded-full bg-muted" />
      </div>

      <div className="flex gap-4">
        <div className="h-3 w-20 rounded bg-muted" />
        <div className="h-3 w-16 rounded bg-muted" />
      </div>

      <div className="flex gap-2">
        <div className="h-6 w-16 rounded-full bg-muted" />
        <div className="h-6 w-20 rounded-full bg-muted" />
        <div className="h-6 w-14 rounded-full bg-muted" />
      </div>

      <div className="h-px w-full bg-line" />

      <div className="flex w-full items-center justify-between gap-3">
        <div className="h-4 w-2/5 rounded bg-muted" />
        <div className="h-8 w-16 rounded-md bg-muted" />
      </div>
    </div>
  );
}

export function RoomGridSkeleton() {
  return (
    <div role="status" aria-label="Loading rooms" className="mt-8">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SKELETON_CARDS.map((_, index) => (
          <SkeletonCard key={index} />
        ))}
      </div>
    </div>
  );
}
