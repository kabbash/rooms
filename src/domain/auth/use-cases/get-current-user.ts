import { getSessionUser } from "@/repositories/auth/session";

/** Returns the currently signed-in user, or null. */
export async function getCurrentUser() {
  return getSessionUser();
}
