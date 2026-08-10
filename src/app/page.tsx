// Temporary theme-token verification harness for T-0.2. Replaced by the
// real vendor/buyer app shells in T-0.10 — this page's only job is to
// prove both themes render from identical markup with correct fonts and
// colours before any component exists to consume the tokens for real.

function ThemePreview({ theme, label }: { theme: "industry" | "editorial"; label: string }) {
  return (
    <div
      data-theme={theme}
      style={{
        background: "var(--bg)",
        color: "var(--text)",
        borderRadius: "var(--radius)",
        border: "1px solid var(--hairline)",
        padding: "2rem",
        flex: 1,
      }}
    >
      <p style={{ fontFamily: "var(--font-display)", fontSize: "1.75rem", fontWeight: 600 }}>
        {label}
      </p>
      <p style={{ fontFamily: "var(--font-body)", marginTop: "0.5rem" }}>
        Body text in var(--font-body) on var(--bg).
      </p>
      <div
        style={{
          background: "var(--surface)",
          borderRadius: "var(--radius)",
          border: "1px solid var(--hairline)",
          padding: "1rem",
          marginTop: "1rem",
        }}
      >
        Surface panel.
      </div>
      <button
        style={{
          background: "var(--accent)",
          color: "var(--surface)",
          borderRadius: "var(--radius-pill, var(--radius))",
          border: "none",
          padding: "0.5rem 1.25rem",
          marginTop: "1rem",
          fontFamily: "var(--font-body)",
        }}
      >
        Accent action
      </button>
    </div>
  );
}

export default function Home() {
  return (
    <main style={{ display: "flex", gap: "1.5rem", padding: "2rem" }}>
      <ThemePreview theme="industry" label="Industry" />
      <ThemePreview theme="editorial" label="Editorial" />
    </main>
  );
}
