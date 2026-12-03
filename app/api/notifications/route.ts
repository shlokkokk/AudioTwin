import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { dbQuery } from "@/lib/db/pool";

export async function GET(request: Request) {
  try {
    const checkRadar = new URL(request.url).searchParams.get("radar") === "1";
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ incomingCount: 0, acceptedCount: 0, radarMatchesCount: 0 });
    }

    const profiles = await dbQuery<{ id: string }>(
      "select id from public.profiles where user_id = $1 limit 1",
      [user.id]
    );
    const me = profiles[0];

    if (!me) {
      return NextResponse.json({ incomingCount: 0, acceptedCount: 0, radarMatchesCount: 0 });
    }

    const [incomingRows, acceptedRows, savedRows] = await Promise.all([
      dbQuery<{ count: string }>(
        "select count(*) from public.connections where target_id = $1 and status = 'pending'",
        [me.id]
      ),
      dbQuery<{ count: string }>(
        "select count(*) from public.connections where requester_id = $1 and status = 'accepted'",
        [me.id]
      ),
      checkRadar
        ? dbQuery<{ criteria: Record<string, unknown> }>(
            "select criteria from public.saved_searches where profile_id = $1 order by created_at desc limit 1",
            [me.id]
          )
        : Promise.resolve([]),
    ]);

    let radarMatchesCount = 0;
    const latestCriteria = savedRows[0]?.criteria;
    if (checkRadar && latestCriteria) {
      try {
        const q = latestCriteria as {
          cityLat?: number | null;
          cityLng?: number | null;
          cityCountryCode?: string | null;
          age?: number | null;
          zodiac?: string | null;
          listenTime?: string | null;
          joinYear?: number | null;
          joinMonth?: number | null;
          topGenre?: string | null;
          topArtists?: string[];
          looseMode?: boolean;
        };
        const matches = await dbQuery<{ profile_id: string }>(
          `select profile_id from public.search_profiles(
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
        radarMatchesCount = matches.length;
      } catch {
        radarMatchesCount = 0;
      }
    }

    return NextResponse.json({
      incomingCount: Number(incomingRows[0]?.count ?? 0),
      acceptedCount: Number(acceptedRows[0]?.count ?? 0),
      radarMatchesCount,
    });
  } catch {
    return NextResponse.json({ incomingCount: 0, acceptedCount: 0, radarMatchesCount: 0 });
  }
}
