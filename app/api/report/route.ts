import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { dbQuery } from "@/lib/db/pool";
import { reportSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Sign in required to report" }, { status: 401 });
    }

    const profiles = await dbQuery<{ id: string }>(
      "select id from public.profiles where user_id = $1 limit 1",
      [user.id]
    );
    const me = profiles[0];

    if (!me) {
      return NextResponse.json({ error: "Profile not found" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = reportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid report" },
        { status: 400 }
      );
    }

    await dbQuery(
      "insert into public.reports (reporter_id, reported_id, reason, details) values ($1, $2, $3, $4)",
      [me.id, parsed.data.reportedId, parsed.data.reason, parsed.data.details]
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not submit report" }, { status: 500 });
  }
}
