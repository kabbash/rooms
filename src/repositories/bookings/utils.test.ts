import { describe, expect, it } from "vitest";
import { SlotTakenError } from "@/domain/bookings/bookings.types";
import { mapBookingError } from "./utils";

describe("mapBookingError", () => {
  it("maps PostgreSQL exclusion constraint errors to SlotTakenError", () => {
    const error = {
      cause: {
        originalCode: "23P01",
      },
    };

    expect(() => mapBookingError(error)).toThrow(SlotTakenError);
  });

  it("rethrows other errors unchanged", () => {
    const error = new Error("Database unavailable");
    let thrownError: unknown;

    try {
      mapBookingError(error);
    } catch (caught) {
      thrownError = caught;
    }

    expect(thrownError).toBe(error);
  });
});
