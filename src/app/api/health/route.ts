import { NextResponse } from "next/server";

/**
 * Lightweight uptime check endpoint (no database access).
 */
export async function GET() {
  return NextResponse.json(
    { ok: true },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
