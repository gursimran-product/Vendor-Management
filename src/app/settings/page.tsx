"use client";

import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import { Banner, Button, Field, Input, Toggle } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";

interface SessionInfo {
  email: string | null;
  role: string | null;
}

// V10, desktop pass. Team access renders read-only (just the signed-in
// user — no invite backend this session, per PROGRESS.md's Phase-1-
// light scope note) rather than shipping a "+ Invite teammate" control
// that would silently do nothing (§3.9's corollary). Notifications
// section is entirely static/disabled, matching the exact required
// copy for a channel that doesn't exist in v3.0 (§3.9).
export default function SettingsPage() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [accountSaved, setAccountSaved] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);

  const [confirmingDeactivate, setConfirmingDeactivate] = useState(false);
  const [deactivated, setDeactivated] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    trpc.auth.session.query().then((s) => setSession({ email: s.email, role: s.role }));
  }, []);

  async function handleAccountSubmit(event: React.FormEvent) {
    event.preventDefault();
    setAccountError(null);
    setAccountSaved(false);
    setBusy(true);
    try {
      await trpc.profile.updateAccount.mutate({ fullName, phone: phone || undefined });
      setAccountSaved(true);
    } catch (err) {
      setAccountError(err instanceof Error ? err.message : "Couldn't save changes.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);
    setBusy(true);
    try {
      await trpc.profile.changePassword.mutate({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setPasswordSaved(true);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Couldn't change your password.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeactivate() {
    setBusy(true);
    try {
      await trpc.profile.deactivateAccount.mutate();
      setDeactivated(true);
    } finally {
      setBusy(false);
    }
  }

  if (deactivated) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <Banner tone="info">Your account has been deactivated — your profile is hidden from buyers and checks are paused. Contact us to reactivate.</Banner>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      <h1 className="[font-family:var(--font-display)] text-2xl font-semibold text-[var(--text)]">Settings</h1>

      <section>
        <h2 className="mb-3 [font-family:var(--font-display)] text-lg font-semibold text-[var(--text)]">Account</h2>
        <form onSubmit={handleAccountSubmit} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Full name" htmlFor="fullName">
              <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your name" />
            </Field>
            <Field label="Phone" htmlFor="phone">
              <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 …" />
            </Field>
          </div>
          <Field label="Email" htmlFor="email">
            <Input id="email" value={session?.email ?? ""} disabled />
          </Field>
          {accountError && <Banner tone="attention">{accountError}</Banner>}
          {accountSaved && <Banner tone="info">Saved.</Banner>}
          <Button type="submit" variant="secondary" size="sm" disabled={busy}>
            Save
          </Button>
        </form>
      </section>

      <section className="border-t border-[var(--hairline)] pt-6">
        <h2 className="mb-3 [font-family:var(--font-display)] text-lg font-semibold text-[var(--text)]">Login &amp; security</h2>
        <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Current password" htmlFor="currentPassword">
              <Input id="currentPassword" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
            </Field>
            <Field label="New password" htmlFor="newPassword" description="At least 8 characters.">
              <Input id="newPassword" type="password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </Field>
          </div>
          {passwordError && <Banner tone="attention">{passwordError}</Banner>}
          {passwordSaved && <Banner tone="info">Password changed. Other sessions have been signed out.</Banner>}
          <Button type="submit" variant="secondary" size="sm" disabled={busy || !currentPassword || newPassword.length < 8}>
            Change password
          </Button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-[var(--hairline)] pt-5">
          <span className="text-sm text-[var(--text)]">Signed in as {session?.email ?? "…"}</span>
          <Button type="button" variant="secondary" size="sm" onClick={() => signOut({ callbackUrl: "/login" })}>
            Sign out
          </Button>
        </div>
      </section>

      <section className="border-t border-[var(--hairline)] pt-6">
        <h2 className="mb-3 [font-family:var(--font-display)] text-lg font-semibold text-[var(--text)]">Team access</h2>
        <div className="flex items-center justify-between border-b border-[var(--hairline)] py-2.5 last:border-b-0">
          <div>
            <div className="text-sm font-medium text-[var(--text)]">{session?.email ?? "…"}</div>
          </div>
          <span className="rounded-[var(--radius)] bg-[var(--surface)] px-2.5 py-1 text-xs capitalize text-[var(--text)] opacity-80">{session?.role ?? "—"}</span>
        </div>
        <p className="mt-3 text-xs text-[var(--text)] opacity-50">Inviting teammates isn&apos;t available in this demo.</p>
      </section>

      <section className="border-t border-[var(--hairline)] pt-6">
        <h2 className="mb-3 [font-family:var(--font-display)] text-lg font-semibold text-[var(--text)]">Notifications</h2>
        <p className="mb-3 text-xs text-[var(--text)] opacity-55">
          Notifications are turned off in this demo — every update appears in the app.
        </p>
        <div className="flex flex-col gap-3 opacity-50">
          <div className="flex items-center justify-between">
            <span className="text-sm text-[var(--text)]">Email me about verification updates</span>
            <Toggle checked={false} disabled onCheckedChange={() => {}} aria-label="Email verification updates" />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-[var(--text)]">SMS for urgent document requests</span>
            <div className="flex items-center gap-2">
              <span className="text-xs">Coming soon</span>
              <Toggle checked={false} disabled onCheckedChange={() => {}} aria-label="SMS notifications" />
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-[var(--hairline)] pt-6">
        <h2 className="mb-2 [font-family:var(--font-display)] text-lg font-semibold text-[var(--text)]">Danger zone</h2>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-md text-xs text-[var(--text)] opacity-60">
            Deactivating hides your profile from buyers and pauses all checks. You can reactivate any time.
          </p>
          {confirmingDeactivate ? (
            <div className="flex shrink-0 gap-2">
              <Button variant="secondary" size="sm" onClick={() => setConfirmingDeactivate(false)}>
                Cancel
              </Button>
              <Button variant="secondary" size="sm" onClick={handleDeactivate} disabled={busy}>
                Confirm
              </Button>
            </div>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setConfirmingDeactivate(true)} className="shrink-0">
              Deactivate account
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}
