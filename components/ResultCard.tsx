"use client";

import { useState } from "react";
import { ShieldAlert, Send } from "lucide-react";
import type { ScoredMatch } from "@/lib/matching/score";

const FIELD_LABELS: Record<string, string> = {
  city: "City",
  age: "Age",
  zodiac: "Star sign",
  listen_time: "Listening time",
  join_date: "Join month & year",
  top_genre: "Top genre",
  top_artists: "Shared artists",
};

interface ResultCardProps {
  match: ScoredMatch;
  rank?: number;
  onRequestSent?: (targetId: string) => void;
}

export function ResultCard({ match, rank, onRequestSent }: ResultCardProps) {
  const [showModal, setShowModal] = useState(false);
  const [message, setMessage] = useState("");
  const [sharedArtistsCount, setSharedArtistsCount] = useState("");
  const [giftedSong, setGiftedSong] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(match.connectionStatus === "pending");
  const [error, setError] = useState<string | null>(null);

  const status = sent ? "pending" : match.connectionStatus ?? null;

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetId: match.id,
          message,
          sharedArtistsCount: sharedArtistsCount ? Number(sharedArtistsCount) : null,
          giftedSong: giftedSong || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not send request");
      } else {
        setSent(true);
        setShowModal(false);
        onRequestSent?.(match.id);
      }
    } catch {
      setError("Network error while sending request");
    } finally {
      setSending(false);
    }
  };

  const matchPct = Math.round(match.score * 100);

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[#141815] p-5 transition-colors hover:bg-[#181d19]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {rank != null && (
              <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-[#1c221d] px-2 text-[11px] font-semibold text-[var(--text-muted)]">
                #{rank}
              </span>
            )}
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">@{match.username}</h3>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                match.label === "Strong"
                  ? "bg-[#ddf279]/15 text-[#ddf279]"
                  : "bg-[#76d7ea]/15 text-[#76d7ea]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  match.label === "Strong" ? "bg-[#ddf279]" : "bg-[#76d7ea]"
                }`}
              />
              {match.label} • {matchPct}%
            </span>
          </div>
          {match.distanceKm != null && (
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              ~{match.distanceKm} km from searched city
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <a
            href={`/report?profile=${match.id}`}
            title="Report profile"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[#1c221d] hover:text-[#f27d52]"
          >
            <ShieldAlert className="h-4 w-4" />
          </a>

          {status === "accepted" ? (
            <a
              href="/connections"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#ddf279] px-4 text-xs font-semibold text-[#0c0f0d]"
            >
              Connected →
            </a>
          ) : (
            <button
              type="button"
              disabled={status === "pending" || status === "declined"}
              onClick={() => setShowModal(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#ddf279] px-4 text-xs font-semibold text-[#0c0f0d] transition-transform hover:scale-[1.02] disabled:bg-[#1c221d] disabled:text-[var(--text-muted)]"
            >
              <Send className="h-3.5 w-3.5" />
              {status === "pending"
                ? "Requested"
                : status === "declined"
                ? "Declined"
                : "Request to connect"}
            </button>
          )}
        </div>
      </div>

      {/* Matched-field chips ONLY — never unmatched fields */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {match.matchedFields.map((field) => (
          <span
            key={field}
            className="rounded-full bg-[#1c221d] px-3 py-1 text-xs text-[var(--text-secondary)]"
          >
            {FIELD_LABELS[field] ?? field}
          </span>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleConnect}
            className="w-full max-w-md space-y-4 rounded-3xl border border-[var(--border-subtle)] bg-[#141815] p-6"
          >
            <h4 className="text-lg font-semibold text-[var(--text-primary)]">
              Connect with @{match.username}
            </h4>
            <p className="text-xs text-[var(--text-secondary)]">
              Your contact handle stays hidden until they accept. Add a quick handshake detail from
              your Wrapped story so they know it&rsquo;s really you.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">
                  Shared artists #
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={sharedArtistsCount}
                  onChange={(e) => setSharedArtistsCount(e.target.value)}
                  placeholder="e.g. 14"
                  className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--border-focus)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">
                  Gifted song (opt.)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={giftedSong}
                  onChange={(e) => setGiftedSong(e.target.value)}
                  placeholder="Song title"
                  className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--border-focus)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">
                Short note (max 200 chars, no links)
              </label>
              <textarea
                rows={3}
                maxLength={200}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Hey! My card said Port Louis, Scorpio, Late night..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--border-focus)] focus:outline-none"
              />
            </div>

            {error && <p className="text-xs text-[#f27d52]">{error}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="min-h-[42px] rounded-full px-4 text-xs font-medium text-[var(--text-secondary)] hover:bg-[#1c221d]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sending}
                className="min-h-[42px] rounded-full bg-[#ddf279] px-5 text-xs font-semibold text-[#0c0f0d] disabled:opacity-50"
              >
                {sending ? "Sending..." : "Send request"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
