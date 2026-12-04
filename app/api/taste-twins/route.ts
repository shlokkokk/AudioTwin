import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { dbQuery } from "@/lib/db/pool";

export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ twins: [] });
    }

    const meRows = await dbQuery<{
      id: string;
      age: number;
      country_code: string;
      top_genre: string | null;
      top_artists: string[];
    }>(
      `select id, age, country_code, top_genre, top_artists
       from public.profiles
       where user_id = $1
       limit 1`,
      [user.id]
    );
    const me = meRows[0];
    if (!me) {
      return NextResponse.json({ twins: [] });
    }

    const rows = await dbQuery<{
      id: string;
      username: string;
      shared_artists: number;
      same_genre: boolean;
      same_country: boolean;
      close_age: boolean;
      taste_score: number;
    }>(
      `with my_artists as (
         select lower(trim(a)) as artist
         from unnest($2::text[]) as a
         where trim(a) <> ''
       )
       select
         p.id,
         p.username,
         (
           select count(*)::int
           from unnest(p.top_artists) pa
           where lower(trim(pa)) in (select artist from my_artists)
         ) as shared_artists,
         ($3::text is not null and p.top_genre is not null and lower(p.top_genre) = lower($3::text)) as same_genre,
         (lower(p.country_code) = lower($4::text)) as same_country,
         (abs(p.age - $5::int) <= 2) as close_age,
         (
           (
             select count(*)::int
             from unnest(p.top_artists) pa
             where lower(trim(pa)) in (select artist from my_artists)
           ) * 3
           + case when ($3::text is not null and p.top_genre is not null and lower(p.top_genre) = lower($3::text)) then 2 else 0 end
           + case when lower(p.country_code) = lower($4::text) then 1 else 0 end
           + case when abs(p.age - $5::int) <= 2 then 1 else 0 end
         )::int as taste_score
       from public.profiles p
       where p.searchable = true
         and p.wrapped_year = 2026
         and p.id <> $1
         and not exists (
           select 1 from public.connections c
           where (c.requester_id = $1 and c.target_id = p.id)
              or (c.requester_id = p.id and c.target_id = $1)
         )
       order by taste_score desc, shared_artists desc, p.created_at desc
       limit 6`,
      [me.id, me.top_artists ?? [], me.top_genre ?? null, me.country_code, me.age]
    );

    const twins = rows
      .filter((r) => r.taste_score >= 2 && (r.shared_artists > 0 || r.same_genre))
      .map((r) => {
        const matchedFields: string[] = [];
        if (r.shared_artists > 0) matchedFields.push("top_artists");
        if (r.same_genre) matchedFields.push("top_genre");
        if (r.same_country) matchedFields.push("city");
        if (r.close_age) matchedFields.push("age");

        const score = Math.min(0.95, Number((0.55 + r.taste_score * 0.05).toFixed(2)));
        return {
          id: r.id,
          username: r.username,
          score,
          label: "Taste Twin" as const,
          sharedArtists: r.shared_artists,
          sameGenre: r.same_genre,
          sameCountry: r.same_country,
          matchedFields,
        };
      });

    return NextResponse.json({ twins });
  } catch {
    return NextResponse.json({ twins: [] });
  }
}
