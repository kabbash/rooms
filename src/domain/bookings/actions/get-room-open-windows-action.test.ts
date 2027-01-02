import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/domain/bookings/use-cases/get-room-open-windows", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/domain/bookings/use-cases/get-room-open-windows")
  >();
  return { ...actual, getRoomOpenWindows: vi.fn() };
});

import {
  getRoomOpenWindows,
  RoomOpenWindowsError,
} from "@/domain/bookings/use-cases/get-room-open-windows";
import { getRoomOpenWindowsAction } from "./get-room-open-windows-action";

const roomId = "room-1";

const start = new Date("2026-12-23T06:00:00.000Z");
const end = new Date("2026-12-23T06:30:00.000Z");
const manualEnd = new Date("2026-12-23T06:15:00.000Z");

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getRoomOpenWindows).mockResolvedValue({
    windows: [{ startsAt: start, endsAt: end }],
    manualIntervals: [{ startsAt: start, endsAt: manualEnd }],
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("getRoomOpenWindowsAction", () => {
  it("forwards the room and day and serializes window dates as ISO strings", async () => {
    const result = await getRoomOpenWindowsAction({
      roomId,
      day: "2026-12-23",
    });

    expect(getRoomOpenWindows).toHaveBeenCalledWith(roomId, "2026-12-23");
    expect(result).toEqual({
      ok: true,
      windows: [
        {
          startsAt: start.toISOString(),
          endsAt: end.toISOString(),
        },
      ],
      manualIntervals: [
        {
          startsAt: start.toISOString(),
          endsAt: manualEnd.toISOString(),
        },
      ],
    });
  });

  it.each([
    undefined,
    { roomId: "", day: "2026-12-23" },
    { roomId, day: "not-a-date" },
    { roomId, day: "2026-02-30" },
  ])("rejects invalid input %#", async (input) => {
    await expect(getRoomOpenWindowsAction(input)).resolves.toEqual({
      ok: false,
      error: "Invalid request.",
    });
    expect(getRoomOpenWindows).not.toHaveBeenCalled();
  });

  it("returns the existing not-found message when the room is missing", async () => {
    vi.mocked(getRoomOpenWindows).mockRejectedValue(
      new RoomOpenWindowsError("ROOM_NOT_FOUND", "Room not found."),
    );

    await expect(
      getRoomOpenWindowsAction({ roomId, day: "2026-12-23" }),
    ).resolves.toEqual({ ok: false, error: "Room not found." });
  });

  it("returns the seat-level room rejection from the use case", async () => {
    vi.mocked(getRoomOpenWindows).mockRejectedValue(
      new RoomOpenWindowsError(
        "ROOM_NOT_WHOLE_ROOM",
        "Only ordinary meeting rooms can use this booking panel.",
      ),
    );

    await expect(
      getRoomOpenWindowsAction({ roomId, day: "2026-12-23" }),
    ).resolves.toEqual({
      ok: false,
      error: "Only ordinary meeting rooms can use this booking panel.",
    });
  });

  it("rejects inactive ordinary rooms using the booking rule message", async () => {
    vi.mocked(getRoomOpenWindows).mockRejectedValue(
      new RoomOpenWindowsError(
        "ROOM_INACTIVE",
        "This room isn't available for booking.",
      ),
    );

    await expect(
      getRoomOpenWindowsAction({ roomId, day: "2026-12-23" }),
    ).resolves.toEqual({
      ok: false,
      error: "This room isn't available for booking.",
    });
  });

  it("handles and logs an unexpected use-case error without exposing it", async () => {
    const internalError = new Error("database detail");
    vi.mocked(getRoomOpenWindows).mockRejectedValue(internalError);
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      getRoomOpenWindowsAction({ roomId, day: "2026-12-23" }),
    ).resolves.toEqual({
      ok: false,
      error: "Couldn't load available times. Please try again.",
    });
    expect(consoleError).toHaveBeenCalledWith(
      "[Bookings] Failed to load room open windows",
      { operation: "getRoomOpenWindows", error: internalError },
    );
  });

  it("does not expose unexpected internal errors", async () => {
    vi.mocked(getRoomOpenWindows).mockRejectedValue(new Error("database detail"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      getRoomOpenWindowsAction({ roomId, day: "2026-12-23" }),
    ).resolves.toEqual({
      ok: false,
      error: "Couldn't load available times. Please try again.",
    });
    expect(consoleError).toHaveBeenCalledOnce();
  });
});
