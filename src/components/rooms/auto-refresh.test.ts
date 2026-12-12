import { afterEach, describe, expect, it, vi } from "vitest";
import { startAutoRefresh } from "./auto-refresh";

function createVisibilityDocument(initialState: DocumentVisibilityState = "visible") {
  const target = new EventTarget();
  let visibilityState = initialState;
  Object.defineProperty(target, "visibilityState", {
    configurable: true,
    get: () => visibilityState,
  });
  const document = target as Document;

  return {
    document,
    setVisibility(state: DocumentVisibilityState) {
      visibilityState = state;
      target.dispatchEvent(new Event("visibilitychange"));
    },
  };
}

describe("startAutoRefresh", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("refreshes after the configured interval while visible", () => {
    vi.useFakeTimers();
    const { document } = createVisibilityDocument("visible");
    const refresh = vi.fn();
    const cleanup = startAutoRefresh(document, 60_000, refresh);

    vi.advanceTimersByTime(59_999);
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledOnce();

    cleanup();
  });

  it("does not refresh while initially hidden", () => {
    vi.useFakeTimers();
    const { document } = createVisibilityDocument("hidden");
    const refresh = vi.fn();
    const cleanup = startAutoRefresh(document, 60_000, refresh);

    vi.advanceTimersByTime(120_000);
    expect(refresh).not.toHaveBeenCalled();
    cleanup();
  });

  it("refreshes immediately when becoming visible and resumes the interval", () => {
    vi.useFakeTimers();
    const { document, setVisibility } = createVisibilityDocument("hidden");
    const refresh = vi.fn();
    const cleanup = startAutoRefresh(document, 60_000, refresh);

    setVisibility("visible");
    expect(refresh).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(2);

    cleanup();
  });

  it("pauses while hidden and does not fire an already scheduled refresh", () => {
    vi.useFakeTimers();
    const { document, setVisibility } = createVisibilityDocument("visible");
    const refresh = vi.fn();
    const cleanup = startAutoRefresh(document, 60_000, refresh);

    vi.advanceTimersByTime(30_000);
    setVisibility("hidden");
    vi.advanceTimersByTime(90_000);
    expect(refresh).not.toHaveBeenCalled();

    cleanup();
  });

  it("cleans up the interval and visibility listener", () => {
    vi.useFakeTimers();
    const { document, setVisibility } = createVisibilityDocument("visible");
    const removeListener = vi.spyOn(document, "removeEventListener");
    const refresh = vi.fn();
    const cleanup = startAutoRefresh(document, 60_000, refresh);

    cleanup();
    expect(vi.getTimerCount()).toBe(0);
    expect(removeListener).toHaveBeenCalledOnce();
    expect(removeListener).toHaveBeenCalledWith(
      "visibilitychange",
      expect.any(Function),
    );

    setVisibility("hidden");
    setVisibility("visible");
    vi.advanceTimersByTime(120_000);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("does not create duplicate intervals or refresh repeatedly on visible events", () => {
    vi.useFakeTimers();
    const { document, setVisibility } = createVisibilityDocument("visible");
    const refresh = vi.fn();
    const cleanup = startAutoRefresh(document, 60_000, refresh);

    expect(vi.getTimerCount()).toBe(1);
    setVisibility("visible");
    setVisibility("visible");
    expect(refresh).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(1);

    setVisibility("hidden");
    setVisibility("hidden");
    expect(vi.getTimerCount()).toBe(0);
    setVisibility("visible");
    setVisibility("visible");
    expect(refresh).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(1);

    cleanup();
  });
});
