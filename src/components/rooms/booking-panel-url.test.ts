import { describe, expect, it } from "vitest";
import { getBookRoomId, updateBookRoomParam } from "./booking-panel-url";

describe("booking panel URL state", () => {
  it("adds the selected room while preserving at and unrelated parameters", () => {
    const search = updateBookRoomParam("at=2026-12-24T10%3A00&view=compact", "room-1");
    const params = new URLSearchParams(search);

    expect(params.get("book")).toBe("room-1");
    expect(params.get("at")).toBe("2026-12-24T10:00");
    expect(params.get("view")).toBe("compact");
  });

  it("removes only book and reads a direct room URL", () => {
    expect(getBookRoomId("at=2026-12-24T10%3A00&book=room-2&view=compact")).toBe("room-2");

    const search = updateBookRoomParam(
      "at=2026-12-24T10%3A00&book=room-2&view=compact",
      null,
    );
    const params = new URLSearchParams(search);

    expect(params.has("book")).toBe(false);
    expect(params.get("at")).toBe("2026-12-24T10:00");
    expect(params.get("view")).toBe("compact");
  });
});
