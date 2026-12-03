import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { dbQuery } from "@/lib/db/pool";
import { connectRequestSchema } from "@/lib/validators";
import { APP_CONFIG } from "@/lib/config";
import { sendPushToUser } from "@/lib/push/sendPush";

export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Please sign in first" }, { status: 401 });
    }

    const meRows = await dbQuery<{ id: string }>(
      "select id from public.profiles where user_id = $1 limit 1",
      [user.id]
    );
    const me = meRows[0];

    if (!me) {
      return NextResponse.json({ error: "Complete your profile first" }, { status: 400 });
    }

    const rows = await dbQuery<{
      id: string;
      requester_id: string;
      target_id: string;
      message: string;
      shared_artists_count: number | null;
      gifted_song: string | null;
      status: string;
      created_at: string;
      other_username: string | null;
      contact_type: string | null;
      contact_value: string | null;
    }>(
      `select
         c.id,
         c.requester_id,
         c.target_id,
         c.message,
         c.shared_artists_count,
         c.gifted_song,
         c.status,
         c.created_at,
         other.username as other_username,
         case when c.status = 'accepted' then ct.type else null end as contact_type,
         case when c.status = 'accepted' then ct.value else null end as contact_value
       from public.connections c
       left join public.profiles other
         on other.id = case when c.requester_id = $1 then c.target_id else c.requester_id end
       left join public.contacts ct
         on ct.profile_id = other.id and c.status = 'accepted'
       where c.requester_id = $1 or c.target_id = $1
       order by c.created_at desc`,
      [me.id]
    );

    const connections = rows.map((r) => {
      const direction = r.requester_id === me.id ? "outgoing" : "incoming";
      const otherProfileId = direction === "outgoing" ? r.target_id : r.requester_id;
      return {
        id: r.id,
        direction,
        status: r.status,
        otherProfileId,
        otherUsername: r.other_username ?? "twin",
        message: r.message,
        sharedArtistsCount: r.shared_artists_count,
        giftedSong: r.gifted_song,
        contact:
          r.status === "accepted" && r.contact_type && r.contact_value
            ? { type: r.contact_type, value: r.contact_value }
            : null,
        createdAt: r.created_at,
      };
    });

    return NextResponse.json({ connections });
  } catch {
    return NextResponse.json({ error: "Could not load connections" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const meRows = await dbQuery<{ id: string; username: string; created_at: string }>(
      "select id, username, created_at from public.profiles where user_id = $1 limit 1",
      [user.id]
    );
    const me = meRows[0];

    if (!me) {
      return NextResponse.json({ error: "Complete your profile first" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = connectRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request" },
        { status: 400 }
      );
    }

    // Rate limit: 5/day for <24h accounts, 10/day after
    const accountAgeMs = Date.now() - new Date(me.created_at).getTime();
    const dailyLimit =
      accountAgeMs < 24 * 60 * 60 * 1000
        ? APP_CONFIG.rateLimits.connectsPerDayNewAccount
        : APP_CONFIG.rateLimits.connectsPerDayEstablished;

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const countRows = await dbQuery<{ count: string }>(
      "select count(*) from public.connections where requester_id = $1 and created_at >= $2",
      [me.id, since]
    );

    if (Number(countRows[0]?.count ?? 0) >= dailyLimit) {
      return NextResponse.json(
        { error: `Daily connection limit reached (${dailyLimit}/day).` },
        { status: 429 }
      );
    }

    const input = parsed.data;
    if (input.targetId === me.id) {
      return NextResponse.json(
        { error: "You cannot send a connection request to yourself." },
        { status: 400 }
      );
    }

    const existingRows = await dbQuery<{ id: string; status: string }>(
      "select id, status from public.connections where requester_id = $1 and target_id = $2 limit 1",
      [me.id, input.targetId]
    );
    const existing = existingRows[0];

    if (existing) {
      if (existing.status === "pending") {
        return NextResponse.json(
          { error: "You already sent a connection request to this twin." },
          { status: 409 }
        );
      }
      if (existing.status === "accepted") {
        return NextResponse.json(
          { error: "You are already connected with this twin." },
          { status: 409 }
        );
      }
      if (existing.status === "blocked") {
        return NextResponse.json({ error: "Unable to send request." }, { status: 403 });
      }
      if (existing.status === "declined") {
        await dbQuery(
          `update public.connections
           set status = 'pending',
               message = $1,
               shared_artists_count = $2,
               gifted_song = $3,
               created_at = now(),
               responded_at = null
           where id = $4`,
          [input.message, input.sharedArtistsCount ?? null, input.giftedSong ?? null, existing.id]
        );

        const targetRows = await dbQuery<{ user_id: string }>(
          "select user_id from public.profiles where id = $1 limit 1",
          [input.targetId]
        );
        if (targetRows[0]?.user_id) {
          await sendPushToUser(targetRows[0].user_id, {
            title: "New Audio Twin request!",
            body: `@${me.username} thinks you're their Spotify Wrapped twin.`,
            url: "/connections",
          });
        }
        return NextResponse.json({ ok: true });
      }
    }

    try {
      await dbQuery(
        `insert into public.connections (
           requester_id, target_id, message, shared_artists_count, gifted_song, status
         )
         values ($1, $2, $3, $4, $5, 'pending')`,
        [
          me.id,
          input.targetId,
          input.message,
          input.sharedArtistsCount ?? null,
          input.giftedSong ?? null,
        ]
      );
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "23505") {
        return NextResponse.json(
          { error: "You already sent a connection request to this twin." },
          { status: 409 }
        );
      }
      if (code === "23503") {
        return NextResponse.json({ error: "Twin profile not found." }, { status: 404 });
      }
      return NextResponse.json({ error: (err as Error)?.message ?? "Could not send request" }, { status: 400 });
    }

    const targetRows = await dbQuery<{ user_id: string }>(
      "select user_id from public.profiles where id = $1 limit 1",
      [input.targetId]
    );
    if (targetRows[0]?.user_id) {
      await sendPushToUser(targetRows[0].user_id, {
        title: "New Audio Twin request!",
        body: `@${me.username} thinks you're their Spotify Wrapped twin.`,
        url: "/connections",
      });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not send request" }, { status: 500 });
  }
}
