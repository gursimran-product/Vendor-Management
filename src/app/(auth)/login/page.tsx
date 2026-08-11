"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button, Field, Input, Banner } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";
import { startGoogleSignIn } from "@/auth/actions";

type IntendedRole = "vendor" | "buyer";
type Mode = "signin" | "signup";

// V1/V1b, demo-light single page: "role selector precedes SSO in DOM
// order" (ERD-AUTH.md FR-AUTH-001 DoD) is the one layout rule this
// session keeps — the separate MV1 mobile layout is Phase-1-full
// polish, not built here. The split marketing rail (B1's dark panel
// with a headline + checklist) *is* built below for the Buyer side,
// since AuthLayout now actually renders Editorial when this toggle
// picks Buyer — a static Industry-only rail would have looked wrong
// the moment that landed.
export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<IntendedRole>("vendor");
  const [mode, setMode] = useState<Mode>("signin");

  // AuthLayout's <html data-theme="industry"> is a safe SSR default —
  // this is the one place in the app a component actively picks the
  // theme rather than just consuming it, because no session/company
  // exists yet for a layout to resolve it from server-side (the
  // mechanism /messages and /disputes use).
  useEffect(() => {
    document.documentElement.dataset.theme = role === "buyer" ? "editorial" : "industry";
  }, [role]);
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  useEffect(() => {
    trpc.auth.googleEnabled.query().then(setGoogleEnabled);
  }, []);

  async function handleGoogleClick() {
    setError(null);
    setGoogleBusy(true);
    try {
      await startGoogleSignIn(role);
    } catch (err) {
      // Auth.js's signIn() completes by throwing Next.js's internal
      // redirect signal — on both success (→ redirectTo) and rejection
      // (→ Auth.js's own error page, e.g. a tampered role-fork cookie
      // or an account-type collision). That must propagate for the
      // navigation to happen; only a genuine exception belongs in the
      // banner below.
      if (err instanceof Error && err.message.startsWith("NEXT_REDIRECT")) throw err;
      setError(err instanceof Error ? err.message : "Google sign-in failed. Please try again.");
      setGoogleBusy(false);
    }
  }

  async function afterSignIn() {
    if (role === "buyer") {
      router.push("/discover");
    } else {
      const session = await trpc.auth.session.query();
      router.push(session.companyId ? "/verification" : "/onboarding/business");
    }
    router.refresh();
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "signup") {
        await trpc.auth.signup.mutate({
          fullName,
          email,
          password,
          intendedRole: role,
          companyName: role === "buyer" ? companyName : undefined,
        });
      }
      const result = await signIn("credentials", { email, password, intendedRole: role, redirect: false });
      if (!result || result.error) {
        setError("Incorrect email or password, or this email is registered under the other account type.");
        return;
      }
      await afterSignIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="[font-family:var(--font-display)] text-2xl font-semibold text-[var(--text)]">TrustBridge</h1>
        <p className="mt-1 text-sm text-[var(--text)] opacity-70">Document-verified sourcing for apparel manufacturing.</p>
      </div>

      {/* Role toggle — first in DOM order, before sign in / create account. */}
      <div role="group" aria-label="I am a" className="flex gap-2">
        {(["vendor", "buyer"] as const).map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={role === r}
            onClick={() => setRole(r)}
            className={`h-10 flex-1 rounded-[var(--radius-pill,var(--radius))] border text-sm font-medium capitalize transition-colors ${
              role === r
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--surface)]"
                : "border-[var(--hairline)] text-[var(--text)]"
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      <div role="group" aria-label="Sign in or create account" className="flex gap-2 border-b border-[var(--hairline)]">
        {(["signin", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
              mode === m ? "border-[var(--accent)] text-[var(--text)]" : "border-transparent text-[var(--text)] opacity-60"
            }`}
          >
            {m === "signin" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {mode === "signup" && (
          <Field label="Full name" htmlFor="fullName" required>
            <Input id="fullName" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </Field>
        )}
        {mode === "signup" && role === "buyer" && (
          <Field label="Company name" htmlFor="companyName" required>
            <Input id="companyName" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          </Field>
        )}
        <Field label="Work email" htmlFor="email" required>
          <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" htmlFor="password" required>
          <Input id="password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>

        {error && <Banner tone="attention">{error}</Banner>}

        <Button type="submit" disabled={busy}>
          {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
        </Button>
      </form>

      <div className="flex items-center gap-3 text-xs uppercase text-[var(--text)] opacity-50">
        <span className="h-px flex-1 bg-[var(--hairline)]" />
        or
        <span className="h-px flex-1 bg-[var(--hairline)]" />
      </div>

      {googleEnabled ? (
        <Button type="button" variant="secondary" onClick={handleGoogleClick} disabled={googleBusy}>
          {googleBusy ? "Redirecting to Google…" : "Continue with Google"}
        </Button>
      ) : (
        <Button type="button" variant="secondary" disabled title="No Google OAuth client is configured for this environment">
          Continue with Google (not configured)
        </Button>
      )}
    </div>
  );
}
