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

- [ ] T-0.1 · Repo, Next.js 15, TypeScript strict — `0.5d`
- [ ] T-0.2 · Tailwind v4, dual theme tokens, self-hosted fonts — `1d`
- [ ] T-0.3 · Supabase wiring, env validation — `0.5d`
- [ ] T-0.4 · Drizzle setup + schema migration 1 (identity) — `1d`
- [ ] T-0.5 · Auth.js v5 — marketplace realm — `1.5d`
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

## Next step (exact)

Run `git init`, enable pnpm via `corepack enable`, then execute **T-0.1**: scaffold Next.js 15 App Router + TypeScript strict (`noUncheckedIndexedAccess`, `noImplicitOverride`) at repo root, with ESLint boundary rule (`src/core` may not import Next/Drizzle; `src/app` may not import `src/db`). DoD: `pnpm build` passes; a deliberate boundary violation fails lint.

## Notes for future sessions

- Repo root is `C:\Users\Gursimran Singh\Documents\Code Folders\Vendor Management Prototype` — `Docs/` holds the spec; app code goes at repo root per `ARCHITECTURE.md §4` (`src/app`, `src/core`, `src/db`, `src/auth`, `src/integrations`, `src/server`, `src/ui`, `supabase/`).
- Load only the `ERD-*.md` file for the domain in play (see `CLAUDE.md §2.1`) — don't load the full ERD set per task.
- Model mix per `CLAUDE.md §2.2`: Sonnet for routine screen/CRUD work, Opus for state machines, the privacy boundary, the upload pipeline, and anything on the release-gate list.
- v3.0 scope: vendor + buyer only, Demo Control instead of admin console, no notifications. Do not build anything admin-shaped beyond Demo Control (Phase 2).
