import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/db/pool";

export async function GET() {
  try {
    const rows = await dbQuery<{ stats: Record<string, number> }>(
      "select public.get_public_stats() as stats"
    );
    const data = rows[0]?.stats;
    if (!data) {
      return NextResponse.json({ total_profiles: 0, total_countries: 0, total_connections: 0 });
    }
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  } catch {
    return NextResponse.json({ total_profiles: 0, total_countries: 0, total_connections: 0 });
  }
}
