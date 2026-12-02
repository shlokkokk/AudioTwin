import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ incomingCount: 0, radarMatchesCount: 0 });
    }

    const { data: me } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!me) {
      return NextResponse.json({ incomingCount: 0, radarMatchesCount: 0 });
    }

    const { count: incomingCount } = await supabase
      .from("connections")
      .select("id", { count: "exact", head: true })
      .eq("target_id", me.id)
      .eq("status", "pending");

    const { count: acceptedCount } = await supabase
      .from("connections")
      .select("id", { count: "exact", head: true })
      .eq("requester_id", me.id)
      .eq("status", "accepted");

    // Check latest saved search for matches
    let radarMatchesCount = 0;
    const { data: saved } = await supabase
      .from("saved_searches")
      .select("criteria")
      .eq("profile_id", me.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (saved?.criteria) {
      const q = saved.criteria as Record<string, unknown>;
      const { data: matches } = await supabase.rpc("search_profiles", {
        p_city_lat: (q.cityLat as number) ?? null,
        p_city_lng: (q.cityLng as number) ?? null,
        p_city_country_code: (q.cityCountryCode as string) ?? null,
        p_age: (q.age as number) ?? null,
        p_zodiac: (q.zodiac as string) ?? null,
        p_listen_time: (q.listenTime as string) ?? null,
        p_join_year: (q.joinYear as number) ?? null,
        p_join_month: (q.joinMonth as number) ?? null,
        p_top_genre: (q.topGenre as string) ?? null,
        p_top_artists: (q.topArtists as string[]) ?? [],
        p_loose_mode: Boolean(q.looseMode),
      });
      radarMatchesCount = Array.isArray(matches) ? matches.length : 0;
    }

    return NextResponse.json({
      incomingCount: incomingCount ?? 0,
      acceptedCount: acceptedCount ?? 0,
      radarMatchesCount,
    });
  } catch {
    return NextResponse.json({ incomingCount: 0, acceptedCount: 0, radarMatchesCount: 0 });
  }
}
