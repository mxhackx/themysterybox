import { describe, expect, it } from "vitest";
import { buildCsp } from "./csp";

describe("buildCsp", () => {
  it("n'autorise ni eval ni code en ligne en production", () => {
    const csp = buildCsp("abc", false);
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic';");
    expect(csp).not.toContain("unsafe-");
  });

  it("autorise eval en développement", () => {
    expect(buildCsp("abc", true)).toContain("'unsafe-eval'");
  });
});
