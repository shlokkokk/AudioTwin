import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { dbQuery } from "@/lib/db/pool";

export async function DELETE() {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Delete user's Aiven DB data (cascades contacts, connections, saved_searches, reports)
    await Promise.all([
      dbQuery("delete from public.profiles where user_id = $1", [user.id]),
      dbQuery("delete from public.search_log where user_id = $1", [user.id]),
      dbQuery("delete from public.push_subscriptions where user_id = $1", [user.id]),
    ]);

    const admin = createAdminSupabase();
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await supabase.auth.signOut();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not delete account" }, { status: 500 });
  }
}
