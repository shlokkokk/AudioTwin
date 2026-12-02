import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!profile) {
      return NextResponse.json({ error: "Complete your profile first" }, { status: 400 });
    }

    const body = (await request.json()) as { criteria?: Record<string, unknown> };
    if (!body.criteria) {
      return NextResponse.json({ error: "Missing search criteria" }, { status: 400 });
    }

    const { error } = await supabase.from("saved_searches").insert({
      profile_id: profile.id,
      criteria: body.criteria,
      notify_email: true,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not save search" }, { status: 500 });
  }
}
