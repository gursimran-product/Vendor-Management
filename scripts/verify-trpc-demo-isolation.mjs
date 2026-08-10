// T-0.7 DoD: "a production build mounts no Demo Control procedure."
// Forces NEXT_PUBLIC_DEMO_CONTROL off *before* importing the router
// module, proving the mount/no-mount branch in
// src/server/routers/index.ts actually omits the demo router when the
// flag is off — the same condition Next.js dead-code-eliminates at
// build time for a real production bundle. Run via
// `pnpm check:trpc-demo-isolation`.

process.env.NEXT_PUBLIC_DEMO_CONTROL = "0";

const { appRouter } = await import("../src/server/routers/index.ts");

const names = Object.keys(appRouter._def.procedures);
const demoProcedures = names.filter((name) => name === "demo" || name.startsWith("demo."));
const hasDemoRouterKey = "demo" in appRouter._def.record;

console.log(`Procedures with NEXT_PUBLIC_DEMO_CONTROL=0: ${names.join(", ") || "(none)"}`);

if (demoProcedures.length > 0 || hasDemoRouterKey) {
  console.error(`✗ Demo Control is present with the flag off: ${[...demoProcedures, hasDemoRouterKey && "demo (router key)"].filter(Boolean).join(", ")}`);
  process.exit(1);
}
console.log("✓ No Demo Control router or procedure present with the flag off.");
