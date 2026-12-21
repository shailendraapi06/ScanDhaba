import { LogOut, Store } from "lucide-react";
import { logoutAction } from "@/lib/admin/actions";

export function NoRestaurantState({ email }: { email: string | null }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-admin p-4 lg:p-8">
      <div className="flex w-full max-w-md flex-col items-center gap-6 rounded-lg border border-outline-variant bg-surface-card p-6 text-center shadow-sm lg:p-8">
        <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-warning-container text-on-warning-container">
          <Store className="h-8 w-8" aria-hidden="true" />
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="text-headline-md font-bold text-on-surface">
            No restaurant linked
          </h1>
          <p className="text-body-md text-on-surface-variant">
            No restaurant is linked to this account. Please contact support.
          </p>
          {email ? (
            <p className="pt-1 text-body-sm text-on-surface-variant">
              Signed in as <span className="font-medium text-on-surface">{email}</span>
            </p>
          ) : null}
        </div>

        <form action={logoutAction} className="w-full">
          <button
            type="submit"
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-error-container px-4 text-label-lg font-semibold text-on-error-container transition-opacity hover:opacity-90"
          >
            <LogOut className="h-5 w-5" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </form>
      </div>
    </main>
  );
}
