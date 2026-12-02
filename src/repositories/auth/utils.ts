import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { CurrentUser } from "@/domain/auth/auth.types";

export const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
} satisfies Prisma.UserSelect;

export type UserRow = Prisma.UserGetPayload<{
  select: typeof userSelect;
}>;

export function toCurrentUser(row: UserRow): CurrentUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
  };
}
