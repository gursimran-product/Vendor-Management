export async function register() {
  // Node runtime only — the Edge runtime doesn't see server secrets and
  // would throw on the serverEnv proxy guard in src/env.ts anyway.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./env");
  }
}
