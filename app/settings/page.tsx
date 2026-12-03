"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { MONTHS } from "@/lib/config";
import { createClient } from "@/lib/supabase/client";

interface ProfileSummary {
  username: string;
  age: number;
  zodiac: string;
  listen_time?: string | null;
  join_month?: number | null;
  join_year?: number | null;
  top_genre?: string | null;
  top_artists?: string[];
  searchable: boolean;
  cities?: { name: string; country_code: string } | null;
}

export default function SettingsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [contact, setContact] = useState<{ type: string; value: string } | null>(null);
  const [savedSearch, setSavedSearch] = useState<Record<string, unknown> | null>(null);
  const [searchable, setSearchable] = useState(true);
  const [togglingSearchable, setTogglingSearchable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [syncedEmail, setSyncedEmail] = useState<string | null>(null);
  const [linkingGoogle, setLinkingGoogle] = useState(false);

  useEffect(() => {
    try {
      const supabase = createClient();
      supabase.auth.getUser().then(({ data }) => {
        if (data.user && !data.user.is_anonymous && data.user.email) {
          setSyncedEmail(data.user.email);
        }
      });
    } catch {
      // ignore
    }

    fetch("/api/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.profile) {
          setProfile(d.profile);
          setSearchable(Boolean(d.profile.searchable));
        }
        if (d?.contact) setContact(d.contact);
        if (d?.savedSearch) setSavedSearch(d.savedSearch);
      })
      .finally(() => setLoading(false));
  }, []);

  const toggleSearchable = async () => {
    if (togglingSearchable) return;
    setTogglingSearchable(true);
    const next = !searchable;
    setSearchable(next);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ searchable: next }),
      });
      setStatus(
        res.ok
          ? next
            ? "Profile is visible in searches."
            : "Profile paused from searches."
          : "Could not update."
      );
    } finally {
      setTogglingSearchable(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!confirm("Delete your profile, contacts, connections, and account permanently?")) {
      return;
    }
    setDeleting(true);
    const res = await fetch("/api/account", { method: "DELETE" });
    if (res.ok) {
      router.push("/");
    } else {
      setStatus("Could not delete account.");
      setDeleting(false);
    }
  };

  const joinMonthName = profile?.join_month
    ? MONTHS.find((m) => m.value === profile.join_month)?.label
    : null;

  const handleLinkGoogle = async () => {
    setLinkingGoogle(true);
    setStatus(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.linkIdentity({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/settings`,
        },
      });
      if (error) {
        setStatus(error.message);
        setLinkingGoogle(false);
      }
    } catch {
      setStatus("Could not link Google account.");
      setLinkingGoogle(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-10 sm:px-6">
      <h1
        className="text-title font-bold text-[var(--text-primary)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        Card &amp; Privacy Settings
      </h1>

      {/* Saved Card Overview */}
      {loading ? (
        <div
          aria-busy="true"
          aria-label="Loading your card"
          className="space-y-4 rounded-3xl border border-[var(--border-subtle)] bg-[#141815] p-6"
        >
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <div className="h-3 w-28 animate-pulse rounded bg-[#1c221d]" />
              <div className="h-5 w-36 animate-pulse rounded bg-[#1c221d]" />
            </div>
            <div className="h-8 w-20 animate-pulse rounded-full bg-[#1c221d]" />
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="space-y-1.5">
                <div className="h-2.5 w-14 animate-pulse rounded bg-[#1c221d]" />
                <div className="h-4 w-24 animate-pulse rounded bg-[#1c221d]" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        profile && (
        <div className="space-y-4 rounded-3xl border border-[var(--border-subtle)] bg-[#141815] p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Your Audio Twin Card
              </p>
              <h2 className="mt-0.5 text-lg font-semibold text-[#ddf279]">@{profile.username}</h2>
            </div>
            <a
              href="/onboarding"
              className="rounded-full bg-[#1c221d] px-4 py-2 text-xs font-medium text-[#76d7ea] hover:bg-[#242b25]"
            >
              Edit card
            </a>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-4 text-xs sm:grid-cols-3">
            <div>
              <span className="text-[var(--text-muted)]">City</span>
              <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                {profile.cities ? `${profile.cities.name}, ${profile.cities.country_code}` : "—"}
              </p>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">Age &amp; Sign</span>
              <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                {profile.age} • {profile.zodiac}
              </p>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">Usually listens</span>
              <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                {profile.listen_time || "Skipped"}
              </p>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">Joined Spotify</span>
              <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                {joinMonthName && profile.join_year
                  ? `${joinMonthName} ${profile.join_year}`
                  : "Skipped"}
              </p>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">Contact</span>
              <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                {contact ? `${contact.type}: ${contact.value}` : "Not set"}
              </p>
            </div>
            {profile.top_genre && (
              <div>
                <span className="text-[var(--text-muted)]">Top genre</span>
                <p className="mt-0.5 font-medium text-[var(--text-primary)]">{profile.top_genre}</p>
              </div>
            )}
          </div>
        </div>
        )
      )}

      {/* Latest Saved Twin Search */}
      {!loading && savedSearch && (
        <div className="space-y-2 rounded-3xl border border-[var(--border-subtle)] bg-[#141815] p-6">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
              Saved Twin Search (Twin Radar)
            </p>
            <a href="/search" className="text-xs font-medium text-[#76d7ea] hover:underline">
              Search again →
            </a>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {[
              savedSearch.age ? `Age ${savedSearch.age}` : null,
              savedSearch.zodiac ? String(savedSearch.zodiac) : null,
              savedSearch.listenTime ? String(savedSearch.listenTime) : null,
              savedSearch.topGenre ? String(savedSearch.topGenre) : null,
            ]
              .filter(Boolean)
              .join(" • ") || "Saved criteria active"}
          </p>
        </div>
      )}

      {/* Cross-Device Google Sync */}
      <div className="space-y-3 rounded-3xl border border-[var(--border-subtle)] bg-[#141815] p-6">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Cross-device sync</h2>
        {syncedEmail ? (
          <p className="text-xs text-[var(--text-secondary)]">
            Synced with Google (<strong className="text-[#ddf279]">{syncedEmail}</strong>). You can
            sign in on any phone or PC.
          </p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-md text-xs text-[var(--text-secondary)]">
              Link Google to keep your card, connections, and Twin Radar across devices.
            </p>
            <button
              type="button"
              disabled={linkingGoogle}
              onClick={handleLinkGoogle}
              className="min-h-[40px] rounded-full bg-[#ddf279] px-5 text-xs font-semibold text-[#0c0f0d] disabled:opacity-50"
            >
              {linkingGoogle ? "Connecting..." : "Sync with Google"}
            </button>
          </div>
        )}
      </div>

      <div className="space-y-4 rounded-3xl border border-[var(--border-subtle)] bg-[#141815] p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Appear in twin searches
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Pause this anytime once you&rsquo;ve found your twin.
            </p>
          </div>
          <button
            type="button"
            disabled={loading || togglingSearchable}
            onClick={toggleSearchable}
            className={`min-h-[40px] rounded-full px-5 text-xs font-semibold transition-colors disabled:opacity-50 ${
              searchable
                ? "bg-[#ddf279] text-[#0c0f0d]"
                : "bg-[#1c221d] text-[var(--text-secondary)]"
            }`}
          >
            {searchable ? "Active" : "Paused"}
          </button>
        </div>

        <div className="border-t border-[var(--border-subtle)] pt-4">
          <a href="/onboarding" className="text-xs font-medium text-[#76d7ea] hover:underline">
            Edit my Audio Twin card details →
          </a>
        </div>

        {status && <p className="text-xs text-[#ddf279]">{status}</p>}
      </div>

      <div className="rounded-3xl border border-[#f27d52]/30 bg-[#141815] p-6">
        <h2 className="text-sm font-semibold text-[#f27d52]">Delete account</h2>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Permanently removes your profile, contact handle, saved searches, and connections.
        </p>
        <button
          type="button"
          disabled={deleting}
          onClick={handleDeleteAccount}
          className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#f27d52]/15 px-5 text-xs font-semibold text-[#f27d52] hover:bg-[#f27d52]/25 disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {deleting ? "Deleting..." : "Delete my account"}
        </button>
      </div>
    </div>
  );
}
