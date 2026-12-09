import { NextResponse } from "next/server";
import pg from "pg";

export async function GET() {
  const url = process.env.DATABASE_URL ?? "(not set)";
  const masked = url.replace(/:([^@]+)@/, ":***@");

  try {
    const host = new URL(url).hostname;
    const pool = new pg.Pool({
      connectionString: url,
      ssl: { rejectUnauthorized: false, servername: host },
      connectionTimeoutMillis: 5000,
    });
    const result = await pool.query("SELECT 1 as test");
    await pool.end();
    return NextResponse.json({ status: "connected", masked, rows: result.rows });
  } catch (e: unknown) {
    const err = e as Error;
    return NextResponse.json({ status: "error", masked, error: err.message }, { status: 500 });
  }
}
