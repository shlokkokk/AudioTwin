import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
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

    const { data: me } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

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

    const { error } = await supabase.from("reports").insert({
      reporter_id: me.id,
      reported_id: parsed.data.reportedId,
      reason: parsed.data.reason,
      details: parsed.data.details,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not submit report" }, { status: 500 });
  }
}
