import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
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

    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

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

    // Cap saved searches per profile to prevent storage abuse
    const { count } = await supabase
      .from("saved_searches")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", profile.id);

    if ((count ?? 0) >= 10) {
      return NextResponse.json(
        { error: "Maximum of 10 saved searches reached." },
        { status: 429 }
      );
    }

    const { error } = await supabase.from("saved_searches").insert({
      profile_id: profile.id,
      criteria: parsed.data,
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
