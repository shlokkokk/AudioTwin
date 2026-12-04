"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, X, Ban, Music2, Bell } from "lucide-react";
import { requestAndSubscribePush, syncPushSubscription } from "@/lib/push/subscribeClient";

interface ConnectionItem {
  id: string;
  direction: "incoming" | "outgoing";
  status: "pending" | "accepted" | "declined" | "blocked";
  otherProfileId: string;
  otherUsername: string;
  message: string;
  sharedArtistsCount?: number | null;
  giftedSong?: string | null;
  contact?: { type: string; value: string } | null;
  createdAt: string;
}

interface TasteTwinItem {
  id: string;
  username: string;
  score: number;
  label: "Taste Twin";
  sharedArtists: number;
  sameGenre: boolean;
  sameCountry: boolean;
}

export default function ConnectionsPage() {
  const [items, setItems] = useState<ConnectionItem[]>([]);
  const [tasteTwins, setTasteTwins] = useState<TasteTwinItem[]>([]);
  const [sentTasteIds, setSentTasteIds] = useState<Record<string, boolean>>({});
  const [sendingTasteId, setSendingTasteId] = useState<string | null>(null);
  const [radarCount, setRadarCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorLink, setErrorLink] = useState<{ href: string; label: string } | null>(null);
  const [notifPerm, setNotifPerm] = useState<string>("unsupported");

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifPerm(Notification.permission);
      if (Notification.permission === "granted") {
        void syncPushSubscription();
      }
    }
  }, []);

  const enableNotifications = async () => {
    const perm = await requestAndSubscribePush();
    setNotifPerm(perm);
    if (perm === "granted") {
      new Notification("AudioTwin alerts enabled", {
        body: "We'll notify you on this device when a twin sends or accepts a request.",
      });
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, notifRes, tasteRes] = await Promise.all([
        fetch("/api/connect"),
        fetch("/api/notifications?radar=1"),
        fetch("/api/taste-twins"),
      ]);
      const data = (await res.json()) as { connections?: ConnectionItem[]; error?: string };
      if (!res.ok) {
        const msg = data.error || "Sign in to view connections";
        if (res.status === 401 || msg.toLowerCase().includes("sign in")) {
          setError("Log in first to view incoming twin requests and accepted connections.");
          setErrorLink({ href: "/login", label: "Log in free →" });
        } else if (msg.toLowerCase().includes("complete your profile")) {
          setError("Add your own Audio Twin card first so twins can find you and send requests.");
          setErrorLink({ href: "/onboarding", label: "Add your card →" });
        } else {
          setError(msg);
          setErrorLink(null);
        }
      } else {
        setError(null);
        setErrorLink(null);
        setItems(data.connections ?? []);
      }
      if (notifRes.ok) {
        const n = (await notifRes.json()) as { radarMatchesCount?: number };
        setRadarCount(n.radarMatchesCount ?? 0);
      }
      if (tasteRes.ok) {
        const t = (await tasteRes.json()) as { twins?: TasteTwinItem[] };
        setTasteTwins(t.twins ?? []);
      }
    } catch {
      setError("Network error loading connections");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const respond = async (id: string, action: "accepted" | "declined" | "blocked") => {
    if (busyId) return;
    setBusyId(id);
    try {
      await fetch(`/api/connect/${id}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const sendTasteRequest = async (twin: TasteTwinItem) => {
    if (sendingTasteId || sentTasteIds[twin.id]) return;
    setSendingTasteId(twin.id);
    try {
      const res = await fetch("/api/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetId: twin.id,
          message: "Hey! Saw we share music taste on AudioTwin.",
          sharedArtistsCount: twin.sharedArtists > 0 ? twin.sharedArtists : undefined,
        }),
      });
      if (res.ok || res.status === 409) {
        setSentTasteIds((prev) => ({ ...prev, [twin.id]: true }));
        await load();
      }
    } finally {
      setSendingTasteId(null);
    }
  };

  const incoming = items.filter((i) => i.direction === "incoming" && i.status === "pending");
  const accepted = items.filter((i) => i.status === "accepted");
  const sent = items.filter((i) => i.direction === "outgoing" && i.status === "pending");

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className="text-title font-bold text-[var(--text-primary)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Connections
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Contact handles unlock only after both sides accept. Check back from this device once
            in a while—or{" "}
            <a href="/settings" className="text-[#76d7ea] underline underline-offset-2">
              sync Google in Settings
            </a>{" "}
            to check from any device.
          </p>
        </div>

        {notifPerm === "default" && (
          <button
            type="button"
            onClick={enableNotifications}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#ddf279]/40 bg-[#141815] px-4 text-xs font-medium text-[#ddf279] hover:bg-[#1c221d]"
          >
            <Bell className="h-3.5 w-3.5" />
            Enable browser alerts
          </button>
        )}
      </div>

      {loading && (
        <div className="space-y-4" aria-busy="true" aria-label="Loading connections">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[#141815] p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="h-4 w-32 animate-pulse rounded-md bg-[#1c221d]" />
                <div className="h-6 w-20 animate-pulse rounded-full bg-[#1c221d]" />
              </div>
              <div className="h-3 w-3/4 animate-pulse rounded-md bg-[#1c221d]" />
              <div className="flex gap-2 pt-1">
                <div className="h-9 w-24 animate-pulse rounded-full bg-[#1c221d]" />
                <div className="h-9 w-24 animate-pulse rounded-full bg-[#1c221d]" />
              </div>
            </div>
          ))}
        </div>
      )}
      {error &&
        (errorLink ? (
          <Link
            href={errorLink.href}
            className="flex flex-col gap-3 rounded-xl border border-[#f27d52]/50 bg-[#f27d52]/15 px-4 py-3.5 text-sm text-[#f27d52] transition-colors hover:bg-[#f27d52]/25 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="leading-snug">{error}</span>
            <span className="inline-flex w-full shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-[#ddf279] px-4 py-2 text-xs font-semibold text-[#0c0f0d] sm:w-auto sm:py-1.5">
              {errorLink.label}
            </span>
          </Link>
        ) : (
          <p className="rounded-xl border border-[var(--border-subtle)] bg-[#141815] p-4 text-sm text-[#f27d52]">
            {error}
          </p>
        ))}

      {!loading && !error && (
        <>
          {radarCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#76d7ea]/35 bg-[#76d7ea]/10 p-4">
              <div>
                <p className="text-sm font-semibold text-[#76d7ea]">
                  Twin Radar: {radarCount} match{radarCount === 1 ? "" : "es"} found!
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Someone matching your saved search is on AudioTwin right now.
                </p>
              </div>
              <a
                href="/search"
                className="inline-flex min-h-[38px] items-center rounded-full bg-[#ddf279] px-4 text-xs font-semibold text-[#0c0f0d]"
              >
                View matches →
              </a>
            </div>
          )}

          {/* Incoming requests */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Incoming ({incoming.length})
            </h2>
            {incoming.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">No pending requests.</p>
            ) : (
              incoming.map((c) => (
                <div
                  key={c.id}
                  className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[#141815] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">
                      @{c.otherUsername}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => respond(c.id, "accepted")}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#ddf279] px-4 text-xs font-semibold text-[#0c0f0d] transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" /> {busyId === c.id ? "..." : "Accept"}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => respond(c.id, "declined")}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#1c221d] px-3.5 text-xs text-[var(--text-secondary)] transition-colors hover:bg-[#242b25] disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" /> Decline
                      </button>
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => respond(c.id, "blocked")}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#1c221d] px-3.5 text-xs text-[#f27d52] transition-colors hover:bg-[#242b25] disabled:opacity-50"
                      >
                        <Ban className="h-3.5 w-3.5" /> Block
                      </button>
                    </div>
                  </div>
                  {(c.sharedArtistsCount != null || c.giftedSong) && (
                    <div className="flex flex-wrap gap-2 text-xs text-[#76d7ea]">
                      {c.sharedArtistsCount != null && (
                        <span className="rounded-full bg-[#76d7ea]/10 px-3 py-1">
                          Shared artists: {c.sharedArtistsCount}
                        </span>
                      )}
                      {c.giftedSong && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#76d7ea]/10 px-3 py-1">
                          <Music2 className="h-3 w-3" /> {c.giftedSong}
                        </span>
                      )}
                    </div>
                  )}
                  {c.message && (
                    <p className="text-sm text-[var(--text-secondary)]">{c.message}</p>
                  )}
                </div>
              ))
            )}
          </section>

          {/* Accepted matches */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Connected ({accepted.length})
            </h2>
            {accepted.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">No accepted twins yet.</p>
            ) : (
              accepted.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ddf279]/25 bg-[#141815] p-5"
                >
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">@{c.otherUsername}</p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {c.contact
                        ? `${c.contact.type}: ${c.contact.value}`
                        : "They have not added a contact handle yet."}
                    </p>
                  </div>
                  <a
                    href={`/report?profile=${c.otherProfileId}`}
                    className="text-xs text-[var(--text-muted)] hover:text-[#f27d52]"
                  >
                    Report
                  </a>
                </div>
              ))
            )}
          </section>

          {/* Sent requests */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Sent ({sent.length})
            </h2>
            {sent.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">No pending outgoing requests.</p>
            ) : (
              sent.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[#141815] px-5 py-4 text-sm"
                >
                  <span className="text-[var(--text-primary)]">@{c.otherUsername}</span>
                  <span className="text-xs text-[var(--text-muted)]">Pending</span>
                </div>
              ))
            )}
          </section>

          {/* Suggested Music Taste Twins (real users with overlapping artists/genre) */}
          {tasteTwins.length > 0 && (
            <section className="space-y-3 pt-2">
              <div>
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[#76d7ea]">
                  Suggested Taste Twins ({tasteTwins.length})
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Real people on AudioTwin who share your top artists or genre (not your
                  Spotify-assigned twin).
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {tasteTwins.map((twin) => {
                  const isSent = Boolean(sentTasteIds[twin.id]);
                  const isBusy = sendingTasteId === twin.id;
                  return (
                    <div
                      key={twin.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-[#76d7ea]/25 bg-[#141815] p-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate font-semibold text-[var(--text-primary)]">
                            @{twin.username}
                          </p>
                          <span className="shrink-0 rounded-full bg-[#76d7ea]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#76d7ea]">
                            Taste Twin
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 text-[11px] text-[var(--text-secondary)]">
                          {twin.sharedArtists > 0 && (
                            <span className="rounded-full bg-[#1c221d] px-2.5 py-0.5 text-[#ddf279]">
                              {twin.sharedArtists} shared artist
                              {twin.sharedArtists === 1 ? "" : "s"}
                            </span>
                          )}
                          {twin.sameGenre && (
                            <span className="rounded-full bg-[#1c221d] px-2.5 py-0.5">
                              Same top genre
                            </span>
                          )}
                          {twin.sameCountry && (
                            <span className="rounded-full bg-[#1c221d] px-2.5 py-0.5">
                              Same country
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isBusy || isSent}
                        onClick={() => sendTasteRequest(twin)}
                        className="inline-flex min-h-[38px] w-full items-center justify-center rounded-full bg-[#ddf279] px-4 text-xs font-semibold text-[#0c0f0d] transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        {isSent ? "Request sent" : isBusy ? "Sending..." : "Send request"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
