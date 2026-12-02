"use client";

import { useState } from "react";
import { APP_CONFIG, LISTEN_TIMES, MONTHS, ZODIAC_SIGNS } from "@/lib/config";
import { CityAutocomplete, type CityOption } from "./CityAutocomplete";
import { TwinOrb } from "./TwinOrb";

export interface TwinCardValues {
  city: CityOption | null;
  age: string;
  zodiac: string;
  listenTime: string;
  joinMonth: string;
  joinYear: string;
  topGenre: string;
  topArtistsRaw: string;
}

interface TwinCardFormProps {
  mode: "onboarding" | "search";
  initialValues?: Partial<TwinCardValues>;
  onSubmit: (values: TwinCardValues, extra?: { looseMode?: boolean }) => Promise<void> | void;
  submitLabel: string;
  isSubmitting?: boolean;
  error?: string | null;
  children?: React.ReactNode;
}

const YEARS = Array.from(
  { length: APP_CONFIG.wrappedYear - 2006 + 1 },
  (_, i) => APP_CONFIG.wrappedYear - i
);

export function TwinCardForm({
  mode,
  initialValues,
  onSubmit,
  submitLabel,
  isSubmitting = false,
  error,
  children,
}: TwinCardFormProps) {
  const [city, setCity] = useState<CityOption | null>(initialValues?.city ?? null);
  const [age, setAge] = useState(initialValues?.age ?? "");
  const [zodiac, setZodiac] = useState(initialValues?.zodiac ?? "");
  const [listenTime, setListenTime] = useState(initialValues?.listenTime ?? "");
  const [customListen, setCustomListen] = useState(false);
  const [joinMonth, setJoinMonth] = useState(initialValues?.joinMonth ?? "");
  const [joinYear, setJoinYear] = useState(initialValues?.joinYear ?? "");
  const [topGenre, setTopGenre] = useState(initialValues?.topGenre ?? "");
  const [topArtistsRaw, setTopArtistsRaw] = useState(initialValues?.topArtistsRaw ?? "");
  const [looseMode, setLooseMode] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit(
      {
        city,
        age,
        zodiac,
        listenTime,
        joinMonth,
        joinYear,
        topGenre,
        topArtistsRaw,
      },
      { looseMode }
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Mirror of the Spotify Audio Twin card layout */}
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[#141815] p-5 sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <TwinOrb size="md" />
          <p className="mt-3 text-xs uppercase tracking-[0.18em] text-[var(--text-muted)]">
            {mode === "onboarding"
              ? "What your twin sees about you"
              : "Copy straight from your twin's card"}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[#ddf279]">
            {mode === "onboarding" ? "Your Audio Twin Card" : "Your audio twin is close to"}
          </h2>
        </div>

        {/* City */}
        <div className="mb-6">
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            City {mode === "search" ? "(or nearby)" : ""}
          </label>
          <CityAutocomplete value={city} onChange={setCity} />
        </div>

        {/* 2x2 Grid mirroring Age | Star sign / Usually listens | Joined Spotify */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Age (18+)
            </label>
            <input
              type="number"
              min={18}
              max={99}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              placeholder="e.g. 33"
              className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Star sign
            </label>
            <select
              value={zodiac}
              onChange={(e) => setZodiac(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--border-focus)] focus:outline-none"
            >
              <option value="">Select sign</option>
              {ZODIAC_SIGNS.map((sign) => (
                <option key={sign} value={sign}>
                  {sign}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Usually listens
              </label>
              <button
                type="button"
                onClick={() => {
                  setCustomListen((v) => !v);
                  setListenTime("");
                }}
                className="text-[11px] text-[#76d7ea] hover:underline"
              >
                {customListen ? "Use presets" : "Card says something else?"}
              </button>
            </div>
            {customListen ? (
              <input
                type="text"
                value={listenTime}
                onChange={(e) => setListenTime(e.target.value)}
                placeholder="Type exact text from card"
                className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:outline-none"
              />
            ) : (
              <select
                value={listenTime}
                onChange={(e) => setListenTime(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--border-focus)] focus:outline-none"
              >
                <option value="">Select time of day</option>
                {LISTEN_TIMES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Joined Spotify
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={joinMonth}
                onChange={(e) => setJoinMonth(e.target.value)}
                aria-label="Join month"
                className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--border-focus)] focus:outline-none"
              >
                <option value="">Month</option>
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <select
                value={joinYear}
                onChange={(e) => setJoinYear(e.target.value)}
                aria-label="Join year"
                className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--border-focus)] focus:outline-none"
              >
                <option value="">Year</option>
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Optional "How you're connected" slide boost */}
        <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
          <p className="mb-3 text-xs font-medium text-[var(--text-secondary)]">
            Optional — from &ldquo;How you&rsquo;re connected&rdquo; slide (boosts accuracy)
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs text-[var(--text-muted)]">
                Shared top genre
              </label>
              <input
                type="text"
                value={topGenre}
                onChange={(e) => setTopGenre(e.target.value)}
                placeholder="e.g. Hindi Pop, Indie Pop"
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[var(--text-muted)]">
                Top artists (comma-separated, max 5)
              </label>
              <input
                type="text"
                value={topArtistsRaw}
                onChange={(e) => setTopArtistsRaw(e.target.value)}
                placeholder="e.g. One Direction, Abhijeet"
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {mode === "search" && (
          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl bg-[#1c221d]/70 p-3.5 text-xs text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={looseMode}
              onChange={(e) => setLooseMode(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#ddf279]"
            />
            <span>
              <strong className="text-[var(--text-primary)]">Loose match mode:</strong> keep
              candidates even if one field differs (helpful if a twin misread their card or had a
              birthday).
            </span>
          </label>
        )}
      </div>

      {children}

      {error && (
        <p className="rounded-xl border border-[#f27d52]/40 bg-[#f27d52]/10 px-4 py-3 text-sm text-[#f27d52]">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="flex min-h-[50px] w-full items-center justify-center rounded-full bg-[#ddf279] px-6 text-sm font-semibold text-[#0c0f0d] transition-transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
      >
        {isSubmitting ? "Working..." : submitLabel}
      </button>
    </form>
  );
}
