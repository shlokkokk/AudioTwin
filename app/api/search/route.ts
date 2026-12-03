import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { dbQuery } from "@/lib/db/pool";
import { searchSchema } from "@/lib/validators";
import { APP_CONFIG } from "@/lib/config";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Please sign in and add your own card before searching." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = searchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid search criteria" },
        { status: 400 }
      );
    }

    // Rate limit: max 15 searches per 24h
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const recentLogs = await dbQuery<{ created_at: string }>(
      `select created_at from public.search_log
       where user_id = $1 and created_at >= $2
       order by created_at asc`,
      [user.id, since]
    );

    const used = recentLogs.length;
    const limit = APP_CONFIG.rateLimits.searchesPerDay;
    if (used >= limit) {
      const oldest = recentLogs[0]?.created_at
        ? new Date(recentLogs[0].created_at).getTime()
        : Date.now();
      const retryAfterMs = Math.max(60_000, oldest + 24 * 60 * 60 * 1000 - Date.now());
      const hours = Math.floor(retryAfterMs / 3_600_000);
      const mins = Math.ceil((retryAfterMs % 3_600_000) / 60_000);
      return NextResponse.json(
        {
          error: `Daily search limit reached (${limit}/day). Try again in ${hours}h ${mins}m.`,
          remaining: 0,
        },
        { status: 429 }
      );
    }

    const q = parsed.data;
    let rows: Array<{
      profile_id: string;
      username: string;
      score: number;
      label: "Strong" | "Possible";
      matched_fields: string[];
      distance_km: number | null;
    }> = [];

    try {
      rows = await dbQuery(
        `select profile_id, username, score, label, matched_fields, distance_km
         from public.search_profiles(
           $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::text[], $12
         )`,
        [
          user.id,
          q.cityLat ?? null,
          q.cityLng ?? null,
          q.cityCountryCode ?? null,
          q.age ?? null,
          q.zodiac ?? null,
          q.listenTime ?? null,
          q.joinYear ?? null,
          q.joinMonth ?? null,
          q.topGenre ?? null,
          q.topArtists ?? [],
          q.looseMode ?? false,
        ]
      );
    } catch (err) {
      const msg = (err as Error)?.message ?? "Search failed";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const meRows = await dbQuery<{ id: string }>(
      "select id from public.profiles where user_id = $1 limit 1",
      [user.id]
    );
    const me = meRows[0];

    const statusByOtherId = new Map<string, string>();
    if (me && rows.length > 0) {
      const conns = await dbQuery<{ requester_id: string; target_id: string; status: string }>(
        `select requester_id, target_id, status
         from public.connections
         where requester_id = $1 or target_id = $1`,
        [me.id]
      );
      for (const c of conns) {
        const otherId = c.requester_id === me.id ? c.target_id : c.requester_id;
        statusByOtherId.set(otherId, c.status);
      }
    }

    const results = rows.map((row) => ({
      id: row.profile_id,
      username: row.username,
      score: row.score,
      label: row.label,
      matchedFields: row.matched_fields,
      distanceKm: row.distance_km ?? undefined,
      connectionStatus: statusByOtherId.get(row.profile_id) ?? null,
    }));

    await dbQuery(
      "insert into public.search_log (user_id, result_count) values ($1, $2)",
      [user.id, results.length]
    );

    return NextResponse.json({
      results,
      remaining: Math.max(0, limit - used - 1),
    });
  } catch {
    return NextResponse.json({ error: "Search service unavailable" }, { status: 500 });
  }
}
