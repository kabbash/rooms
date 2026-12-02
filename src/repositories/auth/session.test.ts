import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/domain/auth/auth.types";

const { mockEnv, mockFindUserByEmail } = vi.hoisted(() => ({
  mockEnv: {
    AUTH_MODE: "dev" as "dev" | "sso",
    DEV_USER_EMAIL: "dev.employee@rooms.local" as string | undefined,
  },
  mockFindUserByEmail: vi.fn(),
}));

vi.mock("@/lib/env", () => ({ env: mockEnv }));

vi.mock("./queries/find-user-by-email", () => ({
  findUserByEmail: mockFindUserByEmail,
}));

import { findUserByEmail } from "./queries/find-user-by-email";
import { getSessionUser, requireUser } from "./session";

const employee: CurrentUser = {
  id: "user-1",
  name: "Dev Employee",
  email: "dev.employee@rooms.local",
  role: "EMPLOYEE",
};

beforeEach(() => {
  vi.clearAllMocks();
  mockEnv.AUTH_MODE = "dev";
  mockEnv.DEV_USER_EMAIL = "dev.employee@rooms.local";
});

describe("getSessionUser", () => {
  it("returns the configured dev user", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(employee);

    const result = await getSessionUser();

    expect(result).toEqual(employee);
    expect(findUserByEmail).toHaveBeenCalledWith("dev.employee@rooms.local");
  });

  it("returns null when auth mode is not dev", async () => {
    mockEnv.AUTH_MODE = "sso";

    const result = await getSessionUser();

    expect(result).toBeNull();
    expect(findUserByEmail).not.toHaveBeenCalled();
  });

  it("returns null when the configured email has no matching user", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(findUserByEmail).mockResolvedValue(null);

    const result = await getSessionUser();

    expect(result).toBeNull();
    expect(warning).toHaveBeenCalled();
    warning.mockRestore();
  });

  it("returns the user when authenticated", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(employee);

    await expect(requireUser()).resolves.toEqual(employee);
  });

  it("throws when no user is authenticated", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(null);

    await expect(requireUser()).rejects.toThrow("unauthenticated");
  });
});
