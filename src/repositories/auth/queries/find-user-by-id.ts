import "server-only";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/domain/auth/auth.types";
import { toCurrentUser, userSelect } from "../utils";

/** Finds a user by id. Returns null when no matching user exists. */
export async function findUserById(userId: string): Promise<CurrentUser | null> {
  const row = await db.user.findUnique({
    where: { id: userId },
    select: userSelect,
  });

  return row ? toCurrentUser(row) : null;
}
