import type { Metadata } from "next";
import { Suspense } from "react";
import { getCurrentUser } from "@/domain/auth/use-cases/get-current-user";

export const metadata: Metadata = { title: "My bookings" };

async function MyBookingsContent() {
  const user = await getCurrentUser();

  return (
    <>
      {user ? (
        <p className="mt-2 text-body-sm text-fg-tertiary">
          Signed in as {user.name} ({user.email})
        </p>
      ) : (
        <p className="mt-2 text-body-sm text-fg-tertiary">Not signed in.</p>
      )}

      <p className="mt-2 text-body-sm text-fg-tertiary">
        Bookings list is not built yet.
      </p>
    </>
  );
}

export default function MyBookingsPage() {
  return (
    <>
      <h1 className="text-h1">My bookings</h1>

      <Suspense
        fallback={
          <p className="mt-2 text-body-sm text-fg-tertiary">Loading user...</p>
        }
      >
        <MyBookingsContent />
      </Suspense>
    </>
  );
}
