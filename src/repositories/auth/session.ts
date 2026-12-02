import "server-only";
import { env } from "@/lib/env";
import type { CurrentUser } from "@/domain/auth/auth.types";
import { findUserByEmail } from "./queries/find-user-by-email";

/** Returns the configured development user, or null when dev auth is disabled. */
export async function getSessionUser(): Promise<CurrentUser | null> {
  if (env.AUTH_MODE !== "dev") {
    return null;
  }

  const user = await findUserByEmail(env.DEV_USER_EMAIL!);

  if (!user) {
    console.warn(
      `[auth] No seeded user found for DEV_USER_EMAIL="${env.DEV_USER_EMAIL}".`,
    );
    return null;
  }

  return user;
}

/** Returns the current user or throws when nobody is authenticated. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getSessionUser();

  if (!user) {
    throw new Error("unauthenticated");
  }

  return user;
}
