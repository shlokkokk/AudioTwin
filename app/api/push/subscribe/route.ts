import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabase } from "@/lib/supabase/server";
import { dbQuery } from "@/lib/db/pool";

const subscribeSchema = z.object({
  endpoint: z.string().url().max(2000),
  keys: z.object({
    p256dh: z.string().min(10).max(500),
    auth: z.string().min(6).max(200),
  }),
});

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = subscribeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid push subscription" }, { status: 400 });
    }

    const { endpoint, keys } = parsed.data;

    await dbQuery(
      `insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, updated_at)
       values ($1, $2, $3, $4, now())
       on conflict (endpoint) do update
       set user_id = excluded.user_id,
           p256dh = excluded.p256dh,
           auth = excluded.auth,
           updated_at = now()`,
      [user.id, endpoint, keys.p256dh, keys.auth]
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not save push subscription" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as { endpoint?: string };
    if (!body?.endpoint) {
      return NextResponse.json({ error: "Missing endpoint" }, { status: 400 });
    }

    await dbQuery(
      "delete from public.push_subscriptions where user_id = $1 and endpoint = $2",
      [user.id, body.endpoint]
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not remove push subscription" }, { status: 500 });
  }
}
