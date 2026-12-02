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
    const { count } = await supabase
      .from("search_log")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", since);

    if ((count ?? 0) >= APP_CONFIG.rateLimits.searchesPerDay) {
      return NextResponse.json(
        { error: "Daily search limit reached (15/day). Try again tomorrow." },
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
    }));

    await supabase.from("search_log").insert({
      user_id: user.id,
      result_count: results.length,
    });

    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ error: "Search service unavailable" }, { status: 500 });
  }
}
