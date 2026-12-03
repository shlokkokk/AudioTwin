import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { connectRespondSchema } from "@/lib/validators";
import { sendPushToUser } from "@/lib/push/sendPush";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = connectRespondSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const { data: updated, error } = await supabase
      .from("connections")
      .update({
        status: parsed.data.action,
        responded_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("requester_id, target_id")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (parsed.data.action === "accepted" && updated) {
      const admin = createAdminSupabase();
      const [{ data: requester }, { data: target }] = await Promise.all([
        admin.from("profiles").select("user_id").eq("id", updated.requester_id).maybeSingle(),
        admin.from("profiles").select("username").eq("id", updated.target_id).maybeSingle(),
      ]);
      if (requester?.user_id) {
        await sendPushToUser(requester.user_id, {
          title: "Twin request accepted!",
          body: `@${target?.username ?? "Your twin"} accepted — tap to see their contact info.`,
          url: "/connections",
        });
      }
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not update connection" }, { status: 500 });
  }
}
