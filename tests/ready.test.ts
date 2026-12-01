import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.doUnmock("@/src/db/client");
  vi.resetModules();
});

describe("GET /api/ready", () => {
  it("returns 200 when the database answers", async () => {
    vi.stubEnv("DATABASE_URL", "file::memory:");
    const { GET } = await import("@/app/api/ready/route");
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ db: "ok" });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("returns 503 without leaking the error when the database is down", async () => {
    vi.resetModules();
    vi.doMock("@/src/db/client", () => ({
      getDb: () => {
        throw new Error("SQLITE_CANTOPEN: /secret/path/daleel.db");
      },
    }));
    const { GET } = await import("@/app/api/ready/route");
    const res = await GET();
    expect(res.status).toBe(503);
    const text = JSON.stringify(await res.json());
    expect(text).toBe('{"db":"down"}');
  });
});