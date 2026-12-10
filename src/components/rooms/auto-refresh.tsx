"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

type VisibilityDocument = Pick<
  Document,
  "visibilityState" | "addEventListener" | "removeEventListener"
>;

/** Starts a visible-page refresh timer and returns its effect cleanup. */
export function startAutoRefresh(
  document: VisibilityDocument,
  intervalMs: number,
  refresh: () => void,
): () => void {
  let interval: ReturnType<typeof setInterval> | undefined;
  let wasVisible = document.visibilityState === "visible";

  const startInterval = () => {
    if (interval !== undefined) return;
    interval = setInterval(refresh, intervalMs);
  };

  const stopInterval = () => {
    if (interval === undefined) return;
    clearInterval(interval);
    interval = undefined;
  };

  const handleVisibilityChange = () => {
    const isVisible = document.visibilityState === "visible";
    if (isVisible === wasVisible) return;

    wasVisible = isVisible;
    if (isVisible) {
      refresh();
      startInterval();
    } else {
      stopInterval();
    }
  };

  document.addEventListener("visibilitychange", handleVisibilityChange);
  if (wasVisible) startInterval();

  return () => {
    stopInterval();
    document.removeEventListener("visibilitychange", handleVisibilityChange);
  };
}

export function AutoRefresh({ intervalMs }: { intervalMs: number }) {
  const router = useRouter();

  useEffect(
    () => startAutoRefresh(document, intervalMs, () => router.refresh()),
    [intervalMs, router],
  );

  return null;
}
