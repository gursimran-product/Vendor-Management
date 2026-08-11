import { createTRPCClient, httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "@/server/routers";

// No @trpc/react-query in this build (kept out per the zero-recurring-
// cost / minimal-dependency posture) — client components call this
// vanilla proxy client directly and manage their own loading/error
// state, rather than through React Query hooks.
export const trpc = createTRPCClient<AppRouter>({
  links: [httpBatchLink({ url: "/api/trpc", transformer: superjson })],
});
