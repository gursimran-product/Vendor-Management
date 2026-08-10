// T-0.7 scaffolds the pipeline; T-0.8 (RBAC policy engine) fills in the
// real matrix-based checks. Only "public" and "authed" are enforced
// today — anything else is accepted by the type but rejected at runtime
// by src/server/middleware/policy.ts until T-0.8 lands.
export type Policy = "public" | "authed" | "demoControl" | (string & {});

export interface ProcedureMeta {
  policy: Policy;
}
