import "server-only";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/domain/auth/auth.types";
import { toCurrentUser, userSelect } from "../utils";

/** Finds a user by email. Returns null when no matching user exists. */
export async function findUserByEmail(
  email: string,
): Promise<CurrentUser | null> {
  const row = await db.user.findUnique({
    where: { email },
    select: userSelect,
  });

  return row ? toCurrentUser(row) : null;
}
