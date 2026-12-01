import { describe, expect, it } from "vitest";
import { createHandlers } from "@/src/services/handlers";

// The db must never be reached when the origin is rejected; for allowed requests it throws, which proves the guard passed.
const handlers = createHandlers({
  db: async () => {
    throw new Error("db reached");
  },
  log: () => {},
});
const post = (headers: Record<string, string>) =>
  handlers.session(
    new Request("http://daleel.test/api/session", {
      method: "POST",
      headers: { "content-type": "application/json", host: "daleel.test", ...headers },
      body: JSON.stringify({ handle: "abc", role: "student" }),
    }),
  );

describe("same-origin guard", () => {
  it("rejects a POST from another site with 403 forbidden_origin", async () => {
    const res = await post({ origin: "https://evil.example" });
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("forbidden_origin");
  });

  it("rejects a malformed Origin", async () => {
    expect((await post({ origin: "not a url" })).status).toBe(403);
  });

  it("lets a same-origin POST through to the handler", async () => {
    expect((await post({ origin: "http://daleel.test" })).status).not.toBe(403);
  });

  it("lets requests without Origin through (curl, tests)", async () => {
    expect((await post({})).status).not.toBe(403);
  });

  it("honors X-Forwarded-Host behind a proxy", async () => {
    const res = await post({ origin: "https://app.example.com", "x-forwarded-host": "app.example.com" });
    expect(res.status).not.toBe(403);
  });
});