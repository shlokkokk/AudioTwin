import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __audiotwinPgPool: Pool | undefined;
}

export function getDbPool(): Pool {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("Missing DATABASE_URL environment variable");
  }

  // Strip sslmode=require from URL string so pg's explicit ssl object controls cert verification cleanly
  const cleanUrl = connectionString.replace(/([?&])sslmode=[^&]+&?/i, "$1").replace(/[?&]$/, "");

  if (!globalThis.__audiotwinPgPool) {
    globalThis.__audiotwinPgPool = new Pool({
      connectionString: cleanUrl,
      ssl: { rejectUnauthorized: false },
      max: 2,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
    });
  }

  return globalThis.__audiotwinPgPool;
}

export async function dbQuery<T extends Record<string, unknown> = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<T[]> {
  const pool = getDbPool();
  const res = await pool.query<T>(text, params);
  return res.rows;
}
