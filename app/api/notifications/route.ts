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

    const [incomingRows, acceptedRows] = await Promise.all([
      dbQuery<{ count: string }>(
        "select count(*) from public.connections where target_id = $1 and status = 'pending'",
        [me.id]
      ),
      dbQuery<{ count: string }>(
        "select count(*) from public.connections where requester_id = $1 and status = 'accepted'",
        [me.id]
      ),
    ]);

    return NextResponse.json({
      incomingCount: Number(incomingRows[0]?.count ?? 0),
      acceptedCount: Number(acceptedRows[0]?.count ?? 0),
      radarMatchesCount: 0,
    });
  } catch {
    return NextResponse.json({ incomingCount: 0, acceptedCount: 0, radarMatchesCount: 0 });
  }
}
