"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, KeyRound, Loader2, LogOut } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { changePasswordSchema } from "@/lib/admin/validation";
import { logoutAction } from "@/lib/admin/actions";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface AccountCardProps {
  restaurantName: string;
  email: string | null;
}

export function AccountCard({ restaurantName, email }: AccountCardProps) {
  const { showToast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = changePasswordSchema.safeParse({
      newPassword,
      confirmPassword,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your password.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: updateError } = await supabase.auth.updateUser({
        password: parsed.data.newPassword,
      });

      if (updateError) {
        const lower = updateError.message.toLowerCase();
        if (lower.includes("same")) {
          setError("New password must be different from your current password.");
        } else if (lower.includes("weak") || lower.includes("short")) {
          setError("Please choose a stronger password (at least 8 characters).");
        } else if (lower.includes("session") || lower.includes("auth")) {
          setError("Please log in again before changing your password.");
        } else {
          setError("Could not update password. Please try again.");
        }
        return;
      }

      setNewPassword("");
      setConfirmPassword("");
      setShowForm(false);
      showToast("Password updated", "success");
    } catch {
      setError(
        "Cannot connect right now. Please check your internet and try again."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm lg:col-span-2">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-headline-md font-bold text-on-surface">Account</h2>
          <p className="text-body-sm text-on-surface-variant">
            Signed in for {restaurantName}
            {email ? ` (${email})` : ""}
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => {
              setShowForm((prev) => !prev);
              setError(null);
            }}
            aria-expanded={showForm}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-outline-admin bg-surface-card px-5 text-label-lg font-semibold text-on-surface transition-colors hover:bg-surface-container sm:w-auto"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>Change Password</span>
          </button>

          <form action={logoutAction} className="w-full sm:w-auto">
            <button
              type="submit"
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-error-container px-5 text-label-lg font-semibold text-on-error-container transition-opacity hover:opacity-90 sm:w-auto"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </form>
        </div>
      </div>

      {showForm ? (
        <form
          onSubmit={handlePasswordSubmit}
          className="flex flex-col gap-4 border-t border-outline-variant pt-4"
          noValidate
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-label-md font-semibold text-on-surface">
                New password
              </span>
              <Input
                type="password"
                autoComplete="new-password"
                minLength={8}
                placeholder="Minimum 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={saving}
                required
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-label-md font-semibold text-on-surface">
                Confirm new password
              </span>
              <Input
                type="password"
                autoComplete="new-password"
                minLength={8}
                placeholder="Type it again"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={saving}
                required
              />
            </label>
          </div>

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md bg-error-container px-3.5 py-2.5 text-body-sm font-medium text-on-error-container"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-charcoal px-6 text-label-md font-semibold text-on-charcoal transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Updating…</span>
                </>
              ) : (
                <span>Update Password</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setNewPassword("");
                setConfirmPassword("");
                setError(null);
              }}
              disabled={saving}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card px-5 text-label-md font-semibold text-on-surface-variant hover:bg-surface-container disabled:opacity-50 sm:w-auto"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
