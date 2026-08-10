import { hash, verify } from "@node-rs/argon2";

// NFR-SEC-003: argon2id tuned to ≈250ms. Empirically calibrated on the
// dev machine (see PROGRESS.md's T-0.5 log) — 64 MiB memory cost, 5
// iterations, single-threaded, ~248ms. Production hardware will differ;
// re-tune if it drifts far from the target band.
// `algorithm: 2` is Argon2id — the package exports it as a `const enum`
// (Algorithm.Argon2id), which TypeScript can't reference under
// `isolatedModules` (required by Next.js's per-file SWC compilation).
const ARGON2_PARAMS = {
  algorithm: 2,
  memoryCost: 65536,
  timeCost: 5,
  parallelism: 1,
} as const;

export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_PARAMS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  return verify(passwordHash, password, ARGON2_PARAMS);
}

// NFR-SEC-006 / ERD-AUTH.md FR-AUTH-005 AC-2: sign-in responses for an
// existing vs. non-existent email must be indistinguishable in body and
// timing. Verifying against a fixed hash when no user is found spends
// roughly the same time as a real verification would.
//
// Precomputed offline (`hashPassword("tb-enumeration-guard-fixed-value")`
// with the params above) rather than hashed lazily on first use — a
// lazily-computed dummy hash makes exactly the first "no such user"
// request pay for both the hash and the verify, doubling its latency
// and defeating the anti-enumeration purpose for that one request.
const DUMMY_HASH =
  "$argon2id$v=19$m=65536,t=5,p=1$7gcdbLK5flLyo70N3mhr1g$4Cz72uFpEnRamONYL8zrlrN7Hx64xM0NjKV+qv+h9ac";

export async function verifyAgainstDummyHash(password: string): Promise<void> {
  await verifyPassword(DUMMY_HASH, password);
}
