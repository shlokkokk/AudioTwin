import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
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

    const { data: me } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!me) {
      return NextResponse.json({ error: "Complete your profile first" }, { status: 400 });
    }

    const { data: rows, error } = await supabase
      .from("connections")
      .select("*")
      .or(`requester_id.eq.${me.id},target_id.eq.${me.id}`)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const admin = createAdminSupabase();
    const otherIds = Array.from(
      new Set(
        (rows ?? []).map((r) => (r.requester_id === me.id ? r.target_id : r.requester_id))
      )
    );

    const usernameMap = new Map<string, string>();
    if (otherIds.length > 0) {
      const { data: profiles } = await admin
        .from("profiles")
        .select("id, username")
        .in("id", otherIds);
      for (const p of profiles ?? []) {
        usernameMap.set(p.id, p.username);
      }
    }

    // Contacts are protected by RLS: only accepted connections return a row
    const acceptedIds = (rows ?? [])
      .filter((r) => r.status === "accepted")
      .map((r) => (r.requester_id === me.id ? r.target_id : r.requester_id));

    const contactMap = new Map<string, { type: string; value: string }>();
    if (acceptedIds.length > 0) {
      const { data: contacts } = await supabase
        .from("contacts")
        .select("profile_id, type, value")
        .in("profile_id", acceptedIds);
      for (const c of contacts ?? []) {
        contactMap.set(c.profile_id, { type: c.type, value: c.value });
      }
    }

    const connections = (rows ?? []).map((r) => {
      const direction = r.requester_id === me.id ? "outgoing" : "incoming";
      const otherProfileId = direction === "outgoing" ? r.target_id : r.requester_id;
      return {
        id: r.id,
        direction,
        status: r.status,
        otherProfileId,
        otherUsername: usernameMap.get(otherProfileId) ?? "twin",
        message: r.message,
        sharedArtistsCount: r.shared_artists_count,
        giftedSong: r.gifted_song,
        contact: r.status === "accepted" ? contactMap.get(otherProfileId) ?? null : null,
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

    const { data: me } = await supabase
      .from("profiles")
      .select("id, username, created_at")
      .eq("user_id", user.id)
      .maybeSingle();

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
    const { count } = await supabase
      .from("connections")
      .select("id", { count: "exact", head: true })
      .eq("requester_id", me.id)
      .gte("created_at", since);

    if ((count ?? 0) >= dailyLimit) {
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

    const { data: existing } = await supabase
      .from("connections")
      .select("id, status")
      .eq("requester_id", me.id)
      .eq("target_id", input.targetId)
      .maybeSingle();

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
        const admin = createAdminSupabase();
        const { error: resetErr } = await admin
          .from("connections")
          .update({
            status: "pending",
            message: input.message,
            shared_artists_count: input.sharedArtistsCount ?? null,
            gifted_song: input.giftedSong ?? null,
            created_at: new Date().toISOString(),
            responded_at: null,
          })
          .eq("id", existing.id);

        if (resetErr) {
          return NextResponse.json({ error: resetErr.message }, { status: 400 });
        }
        const { data: targetProfile } = await admin
          .from("profiles")
          .select("user_id")
          .eq("id", input.targetId)
          .maybeSingle();
        if (targetProfile?.user_id) {
          await sendPushToUser(targetProfile.user_id, {
            title: "New Audio Twin request!",
            body: `@${me.username} thinks you're their Spotify Wrapped twin.`,
            url: "/connections",
          });
        }
        return NextResponse.json({ ok: true });
      }
    }

    const { error: insertErr } = await supabase.from("connections").insert({
      requester_id: me.id,
      target_id: input.targetId,
      message: input.message,
      shared_artists_count: input.sharedArtistsCount ?? null,
      gifted_song: input.giftedSong ?? null,
      status: "pending",
    });

    if (insertErr) {
      if (insertErr.code === "23505") {
        return NextResponse.json(
          { error: "You already sent a connection request to this twin." },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: insertErr.message }, { status: 400 });
    }

    const admin = createAdminSupabase();
    const { data: targetProfile } = await admin
      .from("profiles")
      .select("user_id")
      .eq("id", input.targetId)
      .maybeSingle();
    if (targetProfile?.user_id) {
      await sendPushToUser(targetProfile.user_id, {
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
