export type UserRole = "EMPLOYEE" | "ADMIN";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};
