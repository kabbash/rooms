import { describe, expect, it } from "vitest";
import { canBookOnBehalf, canManageRooms } from "./auth.rules";
import type { CurrentUser } from "./auth.types";

const employee: CurrentUser = {
  id: "employee-1",
  name: "Employee",
  email: "employee@example.com",
  role: "EMPLOYEE",
};

const admin: CurrentUser = {
  id: "admin-1",
  name: "Admin",
  email: "admin@example.com",
  role: "ADMIN",
};

describe("canBookOnBehalf", () => {
  it("denies employees with a reason", () => {
    expect(canBookOnBehalf(employee)).toEqual({
      ok: false,
      reason: "Only admins can book on behalf of other users.",
    });
  });

  it("allows admins", () => {
    expect(canBookOnBehalf(admin)).toEqual({ ok: true });
  });
});

describe("canManageRooms", () => {
  it("denies employees with a reason", () => {
    expect(canManageRooms(employee)).toEqual({
      ok: false,
      reason: "Only admins can manage rooms.",
    });
  });

  it("allows admins", () => {
    expect(canManageRooms(admin)).toEqual({ ok: true });
  });
});
