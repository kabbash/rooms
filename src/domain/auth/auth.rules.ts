import type { CurrentUser } from "./auth.types";

export type PermissionResult = { ok: true } | { ok: false; reason: string };

export function canBookOnBehalf(user: CurrentUser): PermissionResult {
  if (user.role !== "ADMIN") {
    return {
      ok: false,
      reason: "Only admins can book on behalf of other users.",
    };
  }

  return { ok: true };
}

export function canManageRooms(user: CurrentUser): PermissionResult {
  if (user.role !== "ADMIN") {
    return {
      ok: false,
      reason: "Only admins can manage rooms.",
    };
  }

  return { ok: true };
}
