import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { dbQuery } from "@/lib/db/pool";
import { profileSchema } from "@/lib/validators";
import { APP_CONFIG } from "@/lib/config";
import { notifyRadarMatchesForNewProfile } from "@/lib/push/notifyRadarMatches";

export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const profiles = await dbQuery<{
      id: string;
      [key: string]: unknown;
    }>(
      `select p.*,
              case
                when c.geoname_id is not null then json_build_object(
                  'geoname_id', c.geoname_id,
                  'name', c.name,
                  'country_code', c.country_code,
                  'admin1', c.admin1,
                  'lat', c.lat,
                  'lng', c.lng
                )
                else null
              end as cities
       from public.profiles p
       left join public.cities c on c.geoname_id = p.city_id
       where p.user_id = $1
       limit 1`,
      [user.id]
    );
    const profile = profiles[0] ?? null;

    let contact: { type: string; value: string } | null = null;
    let savedSearch: Record<string, unknown> | null = null;
    if (profile) {
      const [contacts, searches] = await Promise.all([
        dbQuery<{ type: string; value: string }>(
          "select type, value from public.contacts where profile_id = $1 limit 1",
          [profile.id]
        ),
        dbQuery<{ criteria: Record<string, unknown> }>(
          "select criteria from public.saved_searches where profile_id = $1 order by created_at desc limit 1",
          [profile.id]
        ),
      ]);
      contact = contacts[0] ?? null;
      savedSearch = searches[0]?.criteria ?? null;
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
    const cities = await dbQuery<{
      geoname_id: number;
      lat: number;
      lng: number;
      country_code: string;
    }>(
      "select geoname_id, lat, lng, country_code from public.cities where geoname_id = $1 limit 1",
      [input.cityId]
    );
    const city = cities[0];

    if (!city) {
      return NextResponse.json({ error: "Selected city not found" }, { status: 400 });
    }

    let profileId: string;
    try {
      const rows = await dbQuery<{ id: string }>(
        `insert into public.profiles (
           user_id, username, wrapped_year, age, zodiac, listen_time,
           join_year, join_month, city_id, lat, lng, country_code,
           top_genre, top_artists, searchable, age_confirmed_at, updated_at
         )
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::text[], $15, now(), now())
         on conflict (user_id) do update
         set username = excluded.username,
             wrapped_year = excluded.wrapped_year,
             age = excluded.age,
             zodiac = excluded.zodiac,
             listen_time = excluded.listen_time,
             join_year = excluded.join_year,
             join_month = excluded.join_month,
             city_id = excluded.city_id,
             lat = excluded.lat,
             lng = excluded.lng,
             country_code = excluded.country_code,
             top_genre = excluded.top_genre,
             top_artists = excluded.top_artists,
             searchable = excluded.searchable,
             age_confirmed_at = now(),
             updated_at = now()
         returning id`,
        [
          user.id,
          input.username,
          APP_CONFIG.wrappedYear,
          input.age,
          input.zodiac,
          input.listenTime ?? null,
          input.joinYear ?? null,
          input.joinMonth ?? null,
          city.geoname_id,
          city.lat,
          city.lng,
          city.country_code,
          input.topGenre ?? null,
          input.topArtists,
          input.searchable,
        ]
      );
      if (!rows[0]) {
        return NextResponse.json({ error: "Could not save profile" }, { status: 400 });
      }
      profileId = rows[0].id;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "23505") {
        return NextResponse.json(
          { error: "That username is already taken. Please pick another." },
          { status: 409 }
        );
      }
      const msg = (err as Error)?.message ?? "Could not save profile";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    if (input.contactType && input.contactValue) {
      await dbQuery(
        `insert into public.contacts (profile_id, type, value, updated_at)
         values ($1, $2, $3, now())
         on conflict (profile_id) do update
         set type = excluded.type,
             value = excluded.value,
             updated_at = now()`,
        [profileId, input.contactType, input.contactValue]
      );
    }

    if (input.searchable) {
      await notifyRadarMatchesForNewProfile(user.id, {
        id: profileId,
        username: input.username,
        age: input.age,
        zodiac: input.zodiac,
        listenTime: input.listenTime ?? "",
        joinYear: input.joinYear ?? 0,
        joinMonth: input.joinMonth ?? 0,
        cityId: city.geoname_id,
        lat: city.lat,
        lng: city.lng,
        countryCode: city.country_code,
        topGenre: input.topGenre ?? null,
        topArtists: input.topArtists,
      });
    }

    return NextResponse.json({ ok: true, profileId });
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

    await dbQuery(
      "update public.profiles set searchable = $1, updated_at = now() where user_id = $2",
      [body.searchable, user.id]
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
