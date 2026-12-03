"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, Share2 } from "lucide-react";
import { TwinCardForm, type TwinCardValues } from "@/components/TwinCardForm";
import { ResultCard } from "@/components/ResultCard";
import type { ScoredMatch } from "@/lib/matching/score";
import { notifyErrorCount } from "@/components/ErrorSupportBanner";

export default function SearchPage() {
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [results, setResults] = useState<ScoredMatch[] | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [lastPayload, setLastPayload] = useState<Record<string, unknown> | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [savingSearch, setSavingSearch] = useState(false);
  const [savedDone, setSavedDone] = useState(false);
  const resultsRef = useRef<HTMLElement | null>(null);

  // Live-sync connection status (pending -> accepted/declined) while viewing results
  useEffect(() => {
    if (!results || results.length === 0) return;
    const syncStatuses = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/connect");
        if (!res.ok) return;
        const data = (await res.json()) as {
          connections?: Array<{ otherProfileId: string; status: string }>;
        };
        const map = new Map<string, string>();
        for (const c of data.connections ?? []) {
          map.set(c.otherProfileId, c.status);
        }
        setResults((prev) =>
          prev
            ? prev.map((m) => ({
                ...m,
                connectionStatus:
                  (map.get(m.id) as ScoredMatch["connectionStatus"]) ?? m.connectionStatus,
              }))
            : prev
        );
      } catch {
        // ignore transient polling error
      }
    };
    const timer = setInterval(syncStatuses, 30_000);
    return () => clearInterval(timer);
  }, [results?.length]);

  const handleSearch = async (
    values: TwinCardValues,
    extra?: { looseMode?: boolean }
  ) => {
    setError(null);
    setSavedNotice(null);
    setSearching(true);

    const topArtists = values.topArtistsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5);

    const payload = {
      cityId: values.city?.geoname_id ?? null,
      cityLat: values.city?.lat ?? null,
      cityLng: values.city?.lng ?? null,
      cityCountryCode: values.city?.country_code ?? null,
      age: values.age ? Number(values.age) : null,
      zodiac: values.zodiac || null,
      listenTime: values.listenTime || null,
      joinYear: values.joinYear ? Number(values.joinYear) : null,
      joinMonth: values.joinMonth ? Number(values.joinMonth) : null,
      topGenre: values.topGenre || null,
      topArtists,
      looseMode: Boolean(extra?.looseMode),
    };

    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        results?: ScoredMatch[];
        remaining?: number;
        error?: string;
      };
      if (!res.ok) {
        if (res.status === 401) {
          setNeedsLogin(true);
          setError("Log in and add your own card first so twins can match back.");
        } else {
          setNeedsLogin(false);
          const msg = data.error || "Search failed";
          setError(msg);
          notifyErrorCount(msg);
        }
        return;
      }
      setNeedsLogin(false);
      setLastPayload(payload);
      setResults(data.results ?? []);
      if (typeof data.remaining === "number") setRemaining(data.remaining);
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    } catch {
      setError("Network error while searching.");
    } finally {
      setSearching(false);
    }
  };

  const handleSaveSearch = async () => {
    if (!lastPayload || savingSearch || savedDone) return;
    setSavingSearch(true);
    setSavedNotice(null);
    try {
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "default"
      ) {
        await Notification.requestPermission().catch(() => {});
      }
      const res = await fetch("/api/saved-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ criteria: lastPayload }),
      });
      if (res.ok) {
        setSavedDone(true);
        setSavedNotice(
          "Twin Radar saved! Check back here once in a while from this device (or sync Google in Settings to check from anywhere)—new twins are joining constantly."
        );
      } else {
        const d = (await res.json()) as { error?: string };
        setSavedNotice(d.error || "Could not save search.");
      }
    } catch {
      setSavedNotice("Network error while saving search.");
    } finally {
      setSavingSearch(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
      <div className="mb-8 space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#76d7ea]/30 bg-[#76d7ea]/10 px-3 py-1 text-xs font-semibold text-[#76d7ea]">
          Step 2 of 2 • Find Your Twin
        </div>
        <h1
          className="text-title font-bold text-[var(--text-primary)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Search for your Audio Twin
        </h1>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          Upload <strong className="text-[var(--text-primary)]">your twin&rsquo;s</strong> Wrapped
          screenshot below to auto-fill, or type at least 3 fields from their card (including
          their city or join date).
        </p>
      </div>

      <TwinCardForm
        mode="search"
        onSubmit={handleSearch}
        submitLabel="Search for my twin"
        isSubmitting={searching}
        error={error}
        errorLink={needsLogin ? { href: "/login", label: "Tap here to log in →" } : null}
      />

      {results !== null && (
        <section ref={resultsRef} className="mt-10 scroll-mt-20 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                {results.length > 0
                  ? `${results.length} potential match${results.length === 1 ? "" : "es"}`
                  : "No matches yet"}
              </h2>
              {remaining !== null && (
                <p className="text-xs text-[var(--text-muted)]">
                  {remaining} searches remaining today
                </p>
              )}
            </div>
            <a
              href="/api/og"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#ddf279] hover:underline"
            >
              <Share2 className="h-3.5 w-3.5" />
              Get share card
            </a>
          </div>

          {results.length > 0 ? (
            <div className="space-y-3">
              {results.map((match, idx) => (
                <ResultCard key={match.id} match={match} rank={idx + 1} />
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-[var(--border-subtle)] bg-[#141815] p-6 text-center">
              <p className="text-sm text-[var(--text-secondary)]">
                Your twin probably hasn&rsquo;t signed up yet—Wrapped just dropped. Save this
                search to your Twin Radar, and check back once in a while from this device (or sync
                Google in Settings to check from any device).
              </p>

              <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
                <button
                  type="button"
                  disabled={savingSearch || savedDone}
                  onClick={handleSaveSearch}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#ddf279] px-5 text-xs font-semibold text-[#0c0f0d] transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <Bell className="h-3.5 w-3.5" />
                  {savedDone
                    ? "Alert saved"
                    : savingSearch
                    ? "Saving..."
                    : "Notify me when someone matches"}
                </button>
                <a
                  href="/api/og"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[#1c221d] px-5 text-xs font-medium text-[var(--text-primary)]"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Download IG / X share card
                </a>
              </div>

              {savedNotice && (
                <p className="mt-3 text-xs text-[#76d7ea]">{savedNotice}</p>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
