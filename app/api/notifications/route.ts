import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ incomingCount: 0, acceptedCount: 0, radarMatchesCount: 0 });
    }

    const { data: me } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!me) {
      return NextResponse.json({ incomingCount: 0, acceptedCount: 0, radarMatchesCount: 0 });
    }

    const [{ count: incomingCount }, { count: acceptedCount }] = await Promise.all([
      supabase
        .from("connections")
        .select("id", { count: "exact", head: true })
        .eq("target_id", me.id)
        .eq("status", "pending"),
      supabase
        .from("connections")
        .select("id", { count: "exact", head: true })
        .eq("requester_id", me.id)
        .eq("status", "accepted"),
    ]);

    return NextResponse.json({
      incomingCount: incomingCount ?? 0,
      acceptedCount: acceptedCount ?? 0,
      radarMatchesCount: 0,
    });
  } catch {
    return NextResponse.json({ incomingCount: 0, acceptedCount: 0, radarMatchesCount: 0 });
  }
}
