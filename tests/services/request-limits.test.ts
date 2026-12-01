import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const req = (ip?: string) =>
  new Request("http://localhost/api/session", {
    method: "POST",
    headers: ip ? { "x-forwarded-for": ip } : {},
  });

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("SESSION_RATE_LIMIT_PER_HOUR", "2");
  vi.stubEnv("RESOLVE_RATE_LIMIT_PER_HOUR", "1");
});
afterEach(() => vi.unstubAllEnvs());

describe("limitRequests", () => {
  it("rejects with 429 rate_limited after the per-IP limit of the bucket", async () => {
    const { limitRequests } = await import("@/src/services/abuse-limits");
    limitRequests(req("203.0.113.9"), "session");
    limitRequests(req("203.0.113.9"), "session");
    expect(() => limitRequests(req("203.0.113.9"), "session")).toThrow(
      expect.objectContaining({ status: 429, code: "rate_limited" }),
    );
  });

  it("keeps buckets and IPs independent", async () => {
    const { limitRequests } = await import("@/src/services/abuse-limits");
    limitRequests(req("203.0.113.9"), "resolve");
    expect(() => limitRequests(req("203.0.113.9"), "session")).not.toThrow();
    expect(() => limitRequests(req("198.51.100.4"), "resolve")).not.toThrow();
    expect(() => limitRequests(req("203.0.113.9"), "resolve")).toThrow(
      expect.objectContaining({ status: 429 }),
    );
  });

  it("does not limit requests without a public client address (local dev)", async () => {
    const { limitRequests } = await import("@/src/services/abuse-limits");
    for (let i = 0; i < 10; i++) expect(() => limitRequests(req(), "session")).not.toThrow();
  });
});