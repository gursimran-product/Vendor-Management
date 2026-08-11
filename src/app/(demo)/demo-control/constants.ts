// Split out of actions.ts: a "use server" file may only export async
// functions — a plain string constant alongside them silently breaks
// the whole module's exports (observed live: Next.js reported "module
// has no exports at all").
export const DEMO_AUTH_COOKIE = "tb.demo-control-auth";
