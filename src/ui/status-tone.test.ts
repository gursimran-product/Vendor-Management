import { describe, it, expect } from "vitest";
import { statusTone } from "./status-tone";

// ERD.md §2.7's positive-status pairing, plus a spot check per tone —
// the full 33-value sweep is exercised visually by scripts/check-
// contrast.mjs; this proves the mapping function itself is correct.
describe("statusTone", () => {
  it("verified is positive", () => {
    expect(statusTone("verified")).toBe("positive");
  });
  it("in_review is progress", () => {
    expect(statusTone("in_review")).toBe("progress");
  });
  it("rejected is attention", () => {
    expect(statusTone("rejected")).toBe("attention");
  });
  it("not_uploaded is neutral", () => {
    expect(statusTone("not_uploaded")).toBe("neutral");
  });
});
