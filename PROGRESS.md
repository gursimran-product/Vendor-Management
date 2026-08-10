# TrustBridge — Build Progress

**Read this file first in any new session.** It is the resumption anchor — what's done, what's next, and why. Update it after every completed task, and always before ending a session.

**Plan of record:** `Docs/IMPLEMENTATION_PLAN.md` (task specs, DoD) · `Docs/CLAUDE.md` (project brief, invariants, model/doc-loading guidance) · `Docs/ERD*.md` (requirements) · `Docs/ARCHITECTURE.md` (system design)

---

## Current phase: Phase 0 — Foundation (14.25 ideal-days, T-0.1 → T-0.16)

## Status: IN PROGRESS

## Prerequisites (P-1…P-6)

| # | Item | Status |
|---|---|---|
| P-1 | GitHub repo | ⬜ Not created — local git only so far |
| P-2 | Supabase project (Mumbai) | ⬜ **Blocked on user** — using local `supabase start` (Docker) meanwhile |
| P-3 | Vercel project | ⬜ **Blocked on user** |
| P-4 | Google OAuth client | ⬜ **Blocked on user** |
| P-5 | Local tooling (Node 22 LTS, pnpm 9+, Docker, Supabase CLI) | 🟡 Node v24 installed (plan wants 22 LTS — noted, not blocking), Docker ✅, pnpm via corepack, Supabase CLI not yet installed |
| P-6 | Secrets generated | ⬜ Not yet — generate at T-0.3 |

**Decision (user, this session):** build locally now with `supabase start`, wire up live Supabase/Vercel/Google OAuth later when the user creates those accounts. Do not block Phase 0 progress on P-2/P-3/P-4.

## Task checklist

- [x] T-0.1 · Repo, Next.js 15, TypeScript strict — `0.5d` — commit `T-0.1: scaffold...`
- [x] T-0.2 · Tailwind v4, dual theme tokens, self-hosted fonts — `1d` — commit `T-0.2: Tailwind v4...`
- [x] T-0.3 · Supabase wiring, env validation — `0.5d` — commit `T-0.3: Supabase local wiring...`
- [x] T-0.4 · Drizzle setup + schema migration 1 (identity) — `1d` — commit `T-0.4: Drizzle identity schema...`
- [ ] T-0.5 · Auth.js v5 — marketplace realm — `1.5d` — NEXT
- [ ] T-0.7 · tRPC scaffolding, error codes, middleware — `1d`
- [ ] T-0.8 · RBAC policy engine — `0.75d`
- [ ] T-0.9 · UI primitives (both themes) — `2d`
- [ ] T-0.10 · App shells & responsive navigation — `1.25d`
- [ ] T-0.11 · Audit log — table, trigger, writer — `1.25d`
- [ ] T-0.12 · Storage buckets, RLS, upload service — `1.5d`
- [ ] T-0.13 · Rate limiting + idempotency — `0.5d`
- [ ] T-0.14 · Platform settings + category document rules (seeded) — `0.5d`
- [ ] T-0.16 · Demo banner, seed skeleton, CI, deploy — `1d`

*(T-0.6 and T-0.15 are removed in v3.0 — no admin auth realm, no email sink. See `IMPLEMENTATION_PLAN.md` §14.4.)*

## Log

- **2026-08-10** — Session start. Confirmed repo is empty except `Docs/`. Confirmed local tooling: Node v24, npm 11, Docker 29, corepack 0.34 present; pnpm and git not yet initialized. User chose to build locally first, wire cloud accounts later.
- **2026-08-11** — T-0.1 done: `git init`; `corepack enable` hit `EPERM` on `C:\Program Files\nodejs\pnpm` (no admin rights) — worked around with `npm install -g pnpm` instead (installs under user AppData, no perms issue). Scaffolded via `pnpm create next-app@15` (pinned — `@latest` gives Next 16, but ARCHITECTURE.md §5 specifies Next.js 15) into a temp dir (create-next-app rejects the repo's actual folder name — spaces/capitals) then moved contents to root. `pnpm install` needed `pnpm approve-builds --all` for `sharp`/`unrs-resolver` postinstall scripts (recorded in `pnpm-workspace.yaml`), and `pnpm build`/`install` needed `confirmModulesPurge: false` in the same file to run non-interactively (no TTY). package.json name fixed to `trustbridge`. tsconfig strict flags added. ESLint boundary rules added (`src/core` no Next/Drizzle/auth imports, `src/app` no direct `src/db` imports) and verified by writing+linting+deleting a deliberate violation. `Docs/**` excluded from ESLint (third-party mockup JS was failing lint on unrelated things). Full `src/{core,db,auth,integrations,server,ui}` + `supabase/migrations` skeleton created with `.gitkeep`. Committed.
- **2026-08-11** — T-0.2 done: theme token files copied verbatim from ARCHITECTURE.md §19.3 (industry + editorial) — first draft accidentally added tokens not in the spec (`--success`, `--radius-pill` on industry), caught and reverted before committing. Fonts: **no vendored font files exist**, so used `next/font/google` (Barlow, Barlow Condensed, Playfair Display, Work Sans) instead of the spec's literal `next/font/local` — Next.js self-hosts Google fonts at build time (downloads once, serves from own origin, zero runtime Google requests), which satisfies the actual privacy/perf requirement even though the loader API differs. **Flagged as a deviation, not silently matched.** Swap to `next/font/local` with no call-site changes if real font files are added later. Wrote `scripts/check-contrast.mjs` (pure Node, parses the CSS files directly, WCAG 2.2 AA on 10 pairs incl. the ERD §2.7 positive-status pairing) — all pass. Root `page.tsx` is a temporary two-panel theme harness (explicitly marked temporary in its own comment) — verified via `curl` against the dev server since no browser tool was available this session (user has Chrome extension installed but chose not to connect it — **do not re-suggest it**). Dev server started/stopped cleanly via direct PID kill (`Get-NetTCPConnection` → `Stop-Process`, since a CommandLine-filtered `Get-CimInstance` kill didn't match). Committed.
- **2026-08-11** — T-0.3 done: Supabase CLI installed as a **local devDependency** (`pnpm add -D supabase`) — the CLI actively refuses global npm installs. Docker Desktop wasn't running; launched it via `Start-Process`, then `supabase init` + `supabase start` while it booted. `major_version: 16` (per ARCHITECTURE.md §5) failed — `LegacyStartInvalidConfigError`, this CLI's local images only support 15/17 — reverted to `17` (the CLI's own scaffolded default) with a comment explaining the deviation; re-pin once the real hosted project exists. First full image pull took several minutes (12 images: postgres, gotrue, postgrest, storage-api, realtime, studio, kong, edge-runtime, logflare, vector, mailpit, postgres-meta) — used a backgrounded `until docker ps ... kong ...` poll rather than blocking sleeps. **Local stack is now running** — `pnpm db:status` to check, `pnpm db:stop` to stop it (left running since T-0.4 needs it next). Wrote `src/env.ts` (Zod schema, server/client split, throws with every failing var named) + `src/instrumentation.ts` (forces eager validation at process boot via Next's `register()` hook, Node runtime only) + `.env.example` (committed, real values blank) + `.env.local` (gitignored, real generated secrets + real local Supabase keys from `supabase status`). **Verified both directions**: booted clean with all vars present; removed `AUTH_SECRET` and confirmed the boot crashed naming exactly that var, then restored it. `pnpm lint` broke afterward — ESLint was linting `supabase/.temp/` (the CLI's generated runtime state, e.g. a bundled edge-runtime `index.ts`) — added it to the ESLint ignore list (it was already gitignored by `supabase init`, just not lint-ignored). All three checks (`build`, `lint`, `typecheck`) clean after that fix. Committed.
- **2026-08-11** — T-0.4 done: installed `drizzle-orm`, `postgres` (postgres.js driver), `drizzle-kit` (dev) — same pnpm build-approval dance as before (esbuild postinstall scripts), added to the `onlyBuiltDependencies` allowlist. Schema in `src/db/schema/` — `enums.ts` (every value copied verbatim from `ERD.md §2.1/2.4/2.5`), `companies.ts`, `users.ts`, `staff-users.ts` (schema only, **stays empty in v3.0** — no staff row is ever seeded, Demo Control stands in), `company-categories.ts` (shared junction, used by both vendor business-domain and buyer sourcing-chip selection against the same 16-value enum), `types.ts` (hand-rolled `citext` customType — Drizzle has no built-in support, ERD §5.8 requires case-insensitive email uniqueness). `drizzle.config.ts` outputs to `supabase/migrations` so Supabase's own migration runner can apply it — **had to rename** the drizzle-kit-generated file from `0000_sweet_warlock.sql` to a `<unix_timestamp>_identity.sql` pattern by hand, since Supabase CLI requires that naming and drizzle-kit doesn't know about it (confirmed this convention from the T-0.3 session's `supabase start` warning about `.gitkeep`). Hand-appended to the generated SQL (Drizzle's schema DSL doesn't model triggers or RLS policies): `CREATE EXTENSION citext` (must precede any table using the type), the `account_type` immutability trigger, a non-superuser `app_user` Postgres role (**RLS is bypassed for superusers** — the `postgres` role used for migrations would silently ignore any policy, so a real runtime connection needs this role), and RLS policies keyed on `current_setting('app.company_id', true)`. **Known open edge case, not solved here:** `companies` INSERT is unrestricted (creating a new company necessarily happens before any company session exists); `users`/`company_categories` INSERT is still tenant-scoped, which will collide with the vendor pre-onboarding case (a user exists before their company does, FR-AUTH-002) — deferred to T-0.5/T-1.1 when the actual sign-up procedure is built and can decide between a service-role bypass or a refined policy. Applied via `pnpm exec supabase db reset` (clean). Wrote `scripts/verify-identity-migration.mjs` (standalone, no test runner exists yet — see below) proving all three DoD claims: migration applies clean, the trigger raises on a raw `UPDATE account_type`, and RLS returns zero rows with no session var set / only the matching tenant's rows with it set / blocks a cross-tenant UPDATE. All four assertions pass. `build`/`lint`/`typecheck` clean. Committed.
  - **Deliberate scope note:** no test runner (Vitest) installed yet — `IMPLEMENTATION_PLAN.md`'s own CI task (T-0.16) is where the plan first calls for a "unit" step in CI, so that's the natural point to stand it up formally; introducing it now for one script would be scope creep ahead of the tasks that actually need it (e.g. T-2.1's state machine).

## Next step (exact)

**T-0.5 · Auth.js v5 — marketplace realm** (`1.5d`) — Auth.js with Google OAuth + credentials (argon2id, breach-list check via k-anonymity). Role fork carried through OAuth `state`. Cookie `tb.session`, `__Host-` prefix, `SameSite=Lax`, 30-day rolling, keyed to `users.sessionVersion` (already in the schema from T-0.4) for revocation. **Google OAuth client (P-4) is still user-blocked** — build and verify the credentials-based path first, wire Google in once the client exists; `src/env.ts` already has `GOOGLE_CLIENT_ID`/`SECRET` as optional for exactly this reason. Files land in `src/auth/` (currently just `.gitkeep`) and `src/app/(auth)/`. Load `Docs/ERD-AUTH.md` for the exact FR-AUTH-001/002/005/008 behaviour and ACs — first task that needs a domain-split ERD file rather than just the always-load core.

After T-0.5: T-0.7 (tRPC scaffolding — needs Auth.js's session shape for `AuthContext`), then T-0.8 (RBAC policy engine, using `ERD-AUTH.md §3`'s permission matrices).

## Notes for future sessions

- Repo root is `C:\Users\Gursimran Singh\Documents\Code Folders\Vendor Management Prototype` — `Docs/` holds the spec; app code goes at repo root per `ARCHITECTURE.md §4` (`src/app`, `src/core`, `src/db`, `src/auth`, `src/integrations`, `src/server`, `src/ui`, `supabase/`).
- Load only the `ERD-*.md` file for the domain in play (see `CLAUDE.md §2.1`) — don't load the full ERD set per task.
- Model mix per `CLAUDE.md §2.2`: Sonnet for routine screen/CRUD work, Opus for state machines, the privacy boundary, the upload pipeline, and anything on the release-gate list.
- v3.0 scope: vendor + buyer only, Demo Control instead of admin console, no notifications. Do not build anything admin-shaped beyond Demo Control (Phase 2).
- **Environment quirks on this machine (Windows, Git Bash tool):**
  - `pnpm` is installed via `npm install -g pnpm`, not corepack (corepack hits `EPERM` on `C:\Program Files\nodejs` without admin rights).
  - `pnpm-workspace.yaml` carries `onlyBuiltDependencies`, `allowBuilds`, and `confirmModulesPurge: false` so `pnpm install`/`build` run non-interactively — don't remove these, they'll start hanging/failing again.
  - Killing background dev servers: filter by port via `Get-NetTCPConnection -LocalPort <port> -State Listen`, not by matching CommandLine text — the latter didn't match reliably.
  - No browser automation tool is connected this session (user declined Chrome extension). Verify rendered output via `curl` + grep, or ask the user to check visually. Don't re-suggest the extension.
- Every task in this phase writes real code and commits at the end of the task, with the commit message naming the task ID and DoD verification performed — keep doing this so `git log` alone reconstructs the build history if `PROGRESS.md` and this session are ever both lost.
