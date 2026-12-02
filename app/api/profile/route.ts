import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { profileSchema } from "@/lib/validators";
import { APP_CONFIG } from "@/lib/config";

export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("*, cities(geoname_id, name, country_code, admin1, lat, lng)")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let contact: { type: string; value: string } | null = null;
    let savedSearch: Record<string, unknown> | null = null;
    if (profile) {
      const { data: c } = await supabase
        .from("contacts")
        .select("type, value")
        .eq("profile_id", profile.id)
        .maybeSingle();
      contact = c ?? null;

      const { data: s } = await supabase
        .from("saved_searches")
        .select("criteria")
        .eq("profile_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      savedSearch = (s?.criteria as Record<string, unknown>) ?? null;
    }

    return NextResponse.json({ profile, contact, savedSearch });
  } catch {
    return NextResponse.json({ error: "Server not configured" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Please sign in first" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = profileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid profile data" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const { data: city, error: cityErr } = await supabase
      .from("cities")
      .select("geoname_id, lat, lng, country_code")
      .eq("geoname_id", input.cityId)
      .single();

    if (cityErr || !city) {
      return NextResponse.json({ error: "Selected city not found" }, { status: 400 });
    }

    const { data: profile, error: upsertErr } = await supabase
      .from("profiles")
      .upsert(
        {
          user_id: user.id,
          username: input.username,
          wrapped_year: APP_CONFIG.wrappedYear,
          age: input.age,
          zodiac: input.zodiac,
          listen_time: input.listenTime ?? null,
          join_year: input.joinYear ?? null,
          join_month: input.joinMonth ?? null,
          city_id: city.geoname_id,
          lat: city.lat,
          lng: city.lng,
          country_code: city.country_code,
          top_genre: input.topGenre ?? null,
          top_artists: input.topArtists,
          searchable: input.searchable,
          age_confirmed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      )
      .select("id")
      .single();

    if (upsertErr || !profile) {
      if (upsertErr?.code === "23505") {
        return NextResponse.json(
          { error: "That username is already taken. Please pick another." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: upsertErr?.message ?? "Could not save profile" },
        { status: 400 }
      );
    }

    if (input.contactType && input.contactValue) {
      await supabase.from("contacts").upsert(
        {
          profile_id: profile.id,
          type: input.contactType,
          value: input.contactValue,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "profile_id" }
      );
    }

    return NextResponse.json({ ok: true, profileId: profile.id });
  } catch {
    return NextResponse.json({ error: "Unexpected server error" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as { searchable?: boolean };
    if (typeof body.searchable !== "boolean") {
      return NextResponse.json({ error: "Invalid update" }, { status: 400 });
    }

    const { error } = await supabase
      .from("profiles")
      .update({ searchable: body.searchable, updated_at: new Date().toISOString() })
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
