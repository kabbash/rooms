import { describe, expect, it } from "vitest";
import { BookRoomInput } from "./bookings.types";

const validInput = {
  roomId: "room-1",
  startsAt: new Date("2026-12-17T10:00:00.000Z"),
  endsAt: new Date("2026-12-17T11:00:00.000Z"),
};

describe("BookRoomInput", () => {
  it("accepts a missing holderId", () => {
    const result = BookRoomInput.safeParse(validInput);

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.holderId).toBeUndefined();
  });

  it("trims a normal title", () => {
    const result = BookRoomInput.safeParse({
      ...validInput,
      title: "  Planning meeting  ",
    });

    expect(result).toMatchObject({
      success: true,
      data: { title: "Planning meeting" },
    });
  });

  it("converts a whitespace-only title to null", () => {
    const result = BookRoomInput.safeParse({ ...validInput, title: "   " });

    expect(result).toMatchObject({ success: true, data: { title: null } });
  });

  it("rejects a title longer than 100 trimmed characters at the title field", () => {
    const result = BookRoomInput.safeParse({
      ...validInput,
      title: `  ${"a".repeat(101)}  `,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toContainEqual(
        expect.objectContaining({ code: "too_big", path: ["title"] }),
      );
    }
  });

  it("leaves an omitted title undefined", () => {
    const result = BookRoomInput.safeParse(validInput);

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.title).toBeUndefined();
  });
});
