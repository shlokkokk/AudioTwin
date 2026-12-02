import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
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
    const { data: recentLogs, count } = await supabase
      .from("search_log")
      .select("created_at", { count: "exact" })
      .eq("user_id", user.id)
      .gte("created_at", since)
      .order("created_at", { ascending: true });

    const used = count ?? 0;
    const limit = APP_CONFIG.rateLimits.searchesPerDay;
    if (used >= limit) {
      const oldest = recentLogs?.[0]?.created_at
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
    const { data, error } = await supabase.rpc("search_profiles", {
      p_city_lat: q.cityLat ?? null,
      p_city_lng: q.cityLng ?? null,
      p_city_country_code: q.cityCountryCode ?? null,
      p_age: q.age ?? null,
      p_zodiac: q.zodiac ?? null,
      p_listen_time: q.listenTime ?? null,
      p_join_year: q.joinYear ?? null,
      p_join_month: q.joinMonth ?? null,
      p_top_genre: q.topGenre ?? null,
      p_top_artists: q.topArtists ?? [],
      p_loose_mode: q.looseMode ?? false,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const { data: me } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    const statusByOtherId = new Map<string, string>();
    if (me && data && data.length > 0) {
      const { data: conns } = await supabase
        .from("connections")
        .select("requester_id, target_id, status")
        .or(`requester_id.eq.${me.id},target_id.eq.${me.id}`);
      for (const c of conns ?? []) {
        const otherId = c.requester_id === me.id ? c.target_id : c.requester_id;
        statusByOtherId.set(otherId, c.status);
      }
    }

    const results = (data ?? []).map((row: {
      id: string;
      username: string;
      score: number;
      label: "Strong" | "Possible";
      matched_fields: string[];
      distance_km: number | null;
    }) => ({
      id: row.id,
      username: row.username,
      score: row.score,
      label: row.label,
      matchedFields: row.matched_fields,
      distanceKm: row.distance_km ?? undefined,
      connectionStatus: statusByOtherId.get(row.id) ?? null,
    }));

    await supabase.from("search_log").insert({
      user_id: user.id,
      result_count: results.length,
    });

    return NextResponse.json({
      results,
      remaining: Math.max(0, limit - used - 1),
    });
  } catch {
    return NextResponse.json({ error: "Search service unavailable" }, { status: 500 });
  }
}
