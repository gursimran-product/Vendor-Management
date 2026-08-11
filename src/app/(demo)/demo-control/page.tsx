import { cookies } from "next/headers";
import { serverEnv } from "@/env";
import { listCases, listDisputes } from "@/server/demo-control";
import { authenticate, approveCase, rejectCase, decideDispute } from "./actions";
import { DEMO_AUTH_COOKIE } from "./constants";

async function isAuthed(): Promise<boolean> {
  const jar = await cookies();
  return jar.get(DEMO_AUTH_COOKIE)?.value === serverEnv.DEMO_CONTROL_SECRET;
}

async function rejectAction(formData: FormData) {
  "use server";
  await rejectCase(String(formData.get("caseId")), String(formData.get("reason")));
}

async function approveAction(formData: FormData) {
  "use server";
  await approveCase(String(formData.get("caseId")));
}

async function decideDisputeAction(formData: FormData) {
  "use server";
  await decideDispute(String(formData.get("disputeId")), String(formData.get("outcome")), String(formData.get("reasoning")));
}

// T-2.5, demo-minimum: overview + decisions only, no tabs/search/mobile
// layout (it is a stage control, not product — ERD.md §4.12b, exempt
// from the six-state DoD by name). Raw tables and native controls only.
export default async function DemoControlPage() {
  if (!(await isAuthed())) {
    return (
      <main style={{ maxWidth: 360, margin: "80px auto", padding: 24, fontFamily: "sans-serif" }}>
        <h1>Demo Control</h1>
        <form action={authenticate}>
          <label>
            Secret
            <input type="password" name="secret" style={{ display: "block", width: "100%", marginTop: 4, marginBottom: 12 }} />
          </label>
          <button type="submit">Enter</button>
        </form>
      </main>
    );
  }

  const cases = await listCases();
  const openDisputes = await listDisputes();

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 24, fontFamily: "sans-serif" }}>
      <h1>Demo Control</h1>
      <p>Every action here is attributed to actor_type=&quot;demo_control&quot;, never &quot;system&quot;.</p>

      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 24 }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #ccc" }}>
            <th style={{ padding: 8 }}>Company</th>
            <th style={{ padding: 8 }}>Status</th>
            <th style={{ padding: 8 }}>Checks</th>
            <th style={{ padding: 8 }}>Decision</th>
          </tr>
        </thead>
        <tbody>
          {cases.map((c) => {
            const checks = c.checks;
            const verified = checks.filter((ch) => ch.status === "verified").length;
            return (
              <tr key={c.id} style={{ borderBottom: "1px solid #eee", verticalAlign: "top" }}>
                <td style={{ padding: 8 }}>
                  {c.companyName}
                  <br />
                  <small>
                    {c.city}, {c.state}
                  </small>
                </td>
                <td style={{ padding: 8 }}>
                  {c.status}
                  {c.status === "rejected" && c.reason && (
                    <>
                      <br />
                      <small>Reason: {c.reason}</small>
                    </>
                  )}
                </td>
                <td style={{ padding: 8 }}>
                  {verified}/{c.requiredCheckCount}
                  <br />
                  <small>{checks.map((ch) => `${ch.label}: ${ch.status}`).join(", ")}</small>
                </td>
                <td style={{ padding: 8 }}>
                  {c.status === "in_review" && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      <form action={approveAction}>
                        <input type="hidden" name="caseId" value={c.id} />
                        <button type="submit">Approve</button>
                      </form>
                      <form action={rejectAction}>
                        <input type="hidden" name="caseId" value={c.id} />
                        <textarea name="reason" placeholder="Reason (10–1000 chars)" rows={2} style={{ width: "100%" }} required minLength={10} maxLength={1000} />
                        <button type="submit">Reject</button>
                      </form>
                    </div>
                  )}
                  {c.status !== "in_review" && <em>Decided</em>}
                </td>
              </tr>
            );
          })}
          {cases.length === 0 && (
            <tr>
              <td colSpan={4} style={{ padding: 8 }}>
                No verification cases yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <h2 style={{ marginTop: 40 }}>Open disputes</h2>
      <p>
        Both parties&apos; text side by side — this is what makes the asymmetric-visibility rule (buyer never sees the vendor&apos;s response
        pre-resolution) demonstrable.
      </p>
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #ccc" }}>
            <th style={{ padding: 8 }}>Order</th>
            <th style={{ padding: 8 }}>Buyer&apos;s claim</th>
            <th style={{ padding: 8 }}>Vendor&apos;s response</th>
            <th style={{ padding: 8 }}>Decision</th>
          </tr>
        </thead>
        <tbody>
          {openDisputes.map((d) => (
            <tr key={d.id} style={{ borderBottom: "1px solid #eee", verticalAlign: "top" }}>
              <td style={{ padding: 8 }}>
                {d.orderReference}
                <br />
                <small>
                  {d.buyerName} vs {d.vendorName}
                </small>
              </td>
              <td style={{ padding: 8, maxWidth: 260 }}>{d.description}</td>
              <td style={{ padding: 8, maxWidth: 260 }}>{d.response}</td>
              <td style={{ padding: 8 }}>
                <form action={decideDisputeAction} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <input type="hidden" name="disputeId" value={d.id} />
                  <select name="outcome" required defaultValue="">
                    <option value="" disabled>
                      Outcome…
                    </option>
                    <option value="buyer_favour">Buyer favour</option>
                    <option value="vendor_favour">Vendor favour</option>
                    <option value="partial">Partial</option>
                    <option value="no_action">No action</option>
                  </select>
                  <textarea name="reasoning" placeholder="Reasoning (10–1000 chars)" rows={2} style={{ width: "100%" }} required minLength={10} maxLength={1000} />
                  <button type="submit">Decide</button>
                </form>
              </td>
            </tr>
          ))}
          {openDisputes.length === 0 && (
            <tr>
              <td colSpan={4} style={{ padding: 8 }}>
                No disputes awaiting a decision.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </main>
  );
}
