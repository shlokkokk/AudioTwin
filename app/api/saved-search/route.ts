import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { dbQuery } from "@/lib/db/pool";
import { searchSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    }

    const profiles = await dbQuery<{ id: string }>(
      "select id from public.profiles where user_id = $1 limit 1",
      [user.id]
    );
    const profile = profiles[0];

    if (!profile) {
      return NextResponse.json({ error: "Complete your profile first" }, { status: 400 });
    }

    const body = (await request.json()) as { criteria?: unknown };
    const parsed = searchSchema.safeParse(body.criteria);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid search criteria" },
        { status: 400 }
      );
    }

    const counts = await dbQuery<{ count: string }>(
      "select count(*) from public.saved_searches where profile_id = $1",
      [profile.id]
    );

    if (Number(counts[0]?.count ?? 0) >= 10) {
      return NextResponse.json(
        { error: "Maximum of 10 saved searches reached." },
        { status: 429 }
      );
    }

    await dbQuery(
      "insert into public.saved_searches (profile_id, criteria, notify_email) values ($1, $2::jsonb, true)",
      [profile.id, JSON.stringify(parsed.data)]
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not save search" }, { status: 500 });
  }
}
