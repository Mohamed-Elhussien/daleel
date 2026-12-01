import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/src/db/client";

// Readiness: can this instance reach its database? /api/health stays a cheap liveness check.
// Never returns error details: this route is public.
export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "cache-control": "no-store" };
  try {
    await getDb().run(sql`SELECT 1`);
    return NextResponse.json({ db: "ok" }, { headers });
  } catch {
    return NextResponse.json({ db: "down" }, { status: 503, headers });
  }
}