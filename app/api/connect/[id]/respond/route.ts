import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { dbQuery } from "@/lib/db/pool";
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

    const meRows = await dbQuery<{ id: string; username: string }>(
      "select id, username from public.profiles where user_id = $1 limit 1",
      [user.id]
    );
    const me = meRows[0];
    if (!me) {
      return NextResponse.json({ error: "Profile not found" }, { status: 400 });
    }

    const updatedRows = await dbQuery<{ requester_id: string; target_id: string }>(
      `update public.connections
       set status = $1, responded_at = now()
       where id = $2 and target_id = $3
       returning requester_id, target_id`,
      [parsed.data.action, id, me.id]
    );
    const updated = updatedRows[0];

    if (!updated) {
      return NextResponse.json({ error: "Connection not found" }, { status: 404 });
    }

    if (parsed.data.action === "accepted") {
      const requesterRows = await dbQuery<{ user_id: string }>(
        "select user_id from public.profiles where id = $1 limit 1",
        [updated.requester_id]
      );
      if (requesterRows[0]?.user_id) {
        await sendPushToUser(requesterRows[0].user_id, {
          title: "Twin request accepted!",
          body: `@${me.username} accepted — tap to see their contact info.`,
          url: "/connections",
        });
      }
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not update connection" }, { status: 500 });
  }
}
