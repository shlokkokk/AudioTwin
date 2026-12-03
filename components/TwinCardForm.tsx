"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { HelpCircle, ChevronDown, ImageUp, Loader2, CheckCircle2, Eye, X } from "lucide-react";
import { APP_CONFIG, LISTEN_TIMES, MONTHS, ZODIAC_SIGNS } from "@/lib/config";
import { parseTwinCardText } from "@/lib/ocr/parseTwinCard";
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
  errorHint?: string | null;
  errorLink?: { href: string; label: string } | null;
  children?: React.ReactNode;
}

const ZODIAC_GLYPHS: Record<string, string> = {
  Aries: "♈",
  Taurus: "♉",
  Gemini: "♊",
  Cancer: "♋",
  Leo: "♌",
  Virgo: "♍",
  Libra: "♎",
  Scorpio: "♏",
  Sagittarius: "♐",
  Capricorn: "♑",
  Aquarius: "♒",
  Pisces: "♓",
};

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
  errorHint,
  errorLink,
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
  const [looseMode, setLooseMode] = useState(true);

  const [showHelp, setShowHelp] = useState(false);
  const [monthOpen, setMonthOpen] = useState(false);
  const [yearOpen, setYearOpen] = useState(false);
  const [loadingSlot, setLoadingSlot] = useState<"info" | "connected" | null>(null);
  const [previewSlide, setPreviewSlide] = useState<"info" | "connected" | null>(null);
  const pushedHistoryRef = useRef(false);

  const closePreview = () => {
    setPreviewSlide(null);
    if (pushedHistoryRef.current && typeof window !== "undefined") {
      pushedHistoryRef.current = false;
      window.history.back();
    }
  };

  useEffect(() => {
    if (!previewSlide || typeof window === "undefined") return;

    if (!pushedHistoryRef.current) {
      window.history.pushState({ twinExampleModal: true }, "");
      pushedHistoryRef.current = true;
    }

    const handlePopState = () => {
      pushedHistoryRef.current = false;
      setPreviewSlide(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closePreview();
      }
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [previewSlide]);
  const [slotStatus, setSlotStatus] = useState<{
    info: { state: "idle" | "done" | "warn"; note?: string };
    connected: { state: "idle" | "done" | "warn"; note?: string };
  }>({
    info: { state: "idle" },
    connected: { state: "idle" },
  });

  const handleScreenshotUpload = async (
    slot: "info" | "connected",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = new Set(["image/png", "image/jpeg", "image/webp"]);
    if (!allowedTypes.has(file.type) || file.size > 10 * 1024 * 1024) {
      setSlotStatus((prev) => ({
        ...prev,
        [slot]: {
          state: "warn",
          note: "Please upload a PNG, JPG, or WebP screenshot under 10 MB.",
        },
      }));
      e.target.value = "";
      return;
    }

    setLoadingSlot(slot);
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng");
      const {
        data: { text },
      } = await worker.recognize(file);
      await worker.terminate();

      const parsed = parseTwinCardText(text);
      const hasInfo = Boolean(
        parsed.cityQuery ||
          parsed.age ||
          parsed.zodiac ||
          parsed.listenTime ||
          (parsed.joinMonth && parsed.joinYear)
      );
      const hasConnected = Boolean(parsed.topGenre || parsed.topArtists?.length);

      // Always apply any detected fields so nothing is wasted
      if (parsed.age) setAge(parsed.age);
      if (parsed.zodiac) setZodiac(parsed.zodiac);
      if (parsed.listenTime) {
        setCustomListen(false);
        setListenTime(parsed.listenTime);
      }
      if (parsed.joinMonth) setJoinMonth(parsed.joinMonth);
      if (parsed.joinYear) setJoinYear(parsed.joinYear);
      if (parsed.topGenre) setTopGenre(parsed.topGenre);
      if (parsed.topArtists?.length) {
        setTopArtistsRaw((prev) => {
          const existing = prev
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
          const merged = Array.from(new Set([...existing, ...parsed.topArtists!])).slice(0, 5);
          return merged.join(", ");
        });
      }

      if (parsed.cityQuery) {
        const res = await fetch(`/api/cities?q=${encodeURIComponent(parsed.cityQuery)}`);
        if (res.ok) {
          const data = (await res.json()) as { cities: CityOption[] };
          if (data.cities?.[0]) {
            setCity(data.cities[0]);
          }
        }
      }

      if (slot === "info") {
        if (hasInfo) {
          const parts = [parsed.cityQuery, parsed.age ? `Age ${parsed.age}` : null, parsed.zodiac]
            .filter(Boolean)
            .join(" • ");
          setSlotStatus((prev) => ({
            ...prev,
            info: { state: "done", note: parts || "Fields auto-filled" },
          }));
        } else if (hasConnected) {
          setSlotStatus((prev) => ({
            ...prev,
            info: {
              state: "warn",
              note: "Wrong slide — that looks like 'How you're connected' (we still filled genre/artists!).",
            },
          }));
        } else {
          setSlotStatus((prev) => ({
            ...prev,
            info: {
              state: "warn",
              note: "Couldn't read twin info — upload the 'Your audio twin is close to...' slide.",
            },
          }));
        }
      } else {
        if (hasConnected) {
          const parts = [parsed.topGenre, ...(parsed.topArtists ?? [])].filter(Boolean).join(" • ");
          setSlotStatus((prev) => ({
            ...prev,
            connected: { state: "done", note: parts || "Genre & artists auto-filled" },
          }));
        } else if (hasInfo) {
          setSlotStatus((prev) => ({
            ...prev,
            connected: {
              state: "warn",
              note: "Wrong slide — that looks like the twin info slide (we still filled those fields!).",
            },
          }));
        } else {
          setSlotStatus((prev) => ({
            ...prev,
            connected: {
              state: "warn",
              note: "Couldn't read genre/artists — upload the 'How you're connected' slide.",
            },
          }));
        }
      }
    } catch {
      setSlotStatus((prev) => ({
        ...prev,
        [slot]: { state: "warn", note: "Could not read image. You can still type below." },
      }));
    } finally {
      setLoadingSlot(null);
      e.target.value = "";
    }
  };

  const selectedMonthLabel =
    MONTHS.find((m) => String(m.value) === joinMonth)?.label ?? "Month";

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
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[#141815] p-5 sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <TwinOrb size="md" />
          <p className="mt-3 text-xs uppercase tracking-[0.18em] text-[var(--text-muted)]">
            {mode === "onboarding"
              ? "Your own profile • what your twin sees"
              : "Copy straight from your twin's card"}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[#ddf279]">
            {mode === "onboarding" ? "About You (Not Your Twin)" : "Your audio twin is close to"}
          </h2>

          {mode === "onboarding" && (
            <button
              type="button"
              onClick={() => setShowHelp((v) => !v)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[#1c221d] px-3.5 py-1.5 text-xs text-[#76d7ea] transition-colors hover:bg-[#242b25]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {showHelp ? "Hide guide" : "How do I find my own info?"}
            </button>
          )}
        </div>

        {mode === "onboarding" && showHelp && (
          <div className="mb-6 space-y-2.5 rounded-2xl border border-[#76d7ea]/25 bg-[#101513] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
            <p className="font-semibold text-[#76d7ea]">
              Where to check your own Spotify details:
            </p>
            <p>
              <strong className="text-[var(--text-primary)]">Joined Spotify (Month &amp; Year):</strong>{" "}
              Search your email inbox for <span className="text-[#ddf279]">&ldquo;Welcome to Spotify&rdquo;</span>{" "}
              and scroll to your oldest email—the date on it is your join month &amp; year. (Or check{" "}
              <span className="underline">spotify.com/account</span> → <em>Member since</em>.)
            </p>
            <p>
              <strong className="text-[var(--text-primary)]">Usually listens:</strong> Check your
              Wrapped <em>Listening Clock / Listening Place</em> story slide, or pick the time of day
              you stream most.
            </p>
            <p>
              <strong className="text-[var(--text-primary)]">Age &amp; Star sign:</strong> Spotify
              calculates both from the Date of birth on{" "}
              <a
                href="https://www.spotify.com/account/profile/"
                target="_blank"
                rel="noreferrer"
                className="text-[#ddf279] underline"
              >
                spotify.com/account/profile
              </a>
              —use that exact age &amp; sign even if you entered a different birth year!
            </p>
          </div>
        )}

        {/* Screenshot Auto-Fill Uploaders */}
        <div className="mb-6">
          <div className={`grid grid-cols-1 gap-3 ${mode === "search" ? "sm:grid-cols-2" : ""}`}>
            {mode === "search" && (
              <div
                className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 text-left transition-colors ${
                  slotStatus.info.state === "done"
                    ? "border-solid border-[#ddf279]/60 bg-[#ddf279]/10"
                    : slotStatus.info.state === "warn"
                    ? "border-dashed border-[#f27d52]/60 bg-[#f27d52]/10"
                    : "border-dashed border-[#ddf279]/35 bg-[#101513] hover:border-[#ddf279]/70 hover:bg-[#171d19]"
                }`}
              >
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    id={`upload-info-slide-${mode}`}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleScreenshotUpload("info", e)}
                    className="sr-only"
                  />
                  <img
                    src="/examples/twin-info-slide.jpg"
                    alt="Example twin info slide"
                    className="h-14 w-8 shrink-0 rounded-lg border border-white/15 object-cover"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#ddf279]">
                      <span className="flex items-center gap-1.5">
                        {loadingSlot === "info" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : slotStatus.info.state === "done" ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <ImageUp className="h-3.5 w-3.5" />
                        )}
                        <span>1. Twin&rsquo;s Info Slide</span>
                      </span>
                      {slotStatus.info.state !== "idle" && (
                        <span className="text-[10px] font-medium underline opacity-80">
                          Re-upload
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
                      {slotStatus.info.note ? (
                        slotStatus.info.note
                      ) : (
                        <>
                          Upload the{" "}
                          <strong className="text-[var(--text-primary)]">
                            &ldquo;Your audio twin is close to…&rdquo;
                          </strong>{" "}
                          slide.
                        </>
                      )}
                    </p>
                  </div>
                </label>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setPreviewSlide("info")}
                    className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1c221d] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[#242b25] hover:text-[var(--text-primary)]"
                  >
                    <Eye className="h-3 w-3" />
                    <span>See example</span>
                  </button>
                  <label
                    htmlFor={`upload-info-slide-${mode}`}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#ddf279]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#ddf279] transition-colors hover:bg-[#ddf279]/25"
                  >
                    <ImageUp className="h-3 w-3" />
                    <span>{slotStatus.info.state !== "idle" ? "Replace photo" : "Click to upload"}</span>
                  </label>
                </div>
              </div>
            )}

            <div
              className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 text-left transition-colors ${
                slotStatus.connected.state === "done"
                  ? "border-solid border-[#76d7ea]/60 bg-[#76d7ea]/10"
                  : slotStatus.connected.state === "warn"
                  ? "border-dashed border-[#f27d52]/60 bg-[#f27d52]/10"
                  : "border-dashed border-[#76d7ea]/35 bg-[#101513] hover:border-[#76d7ea]/70 hover:bg-[#171d19]"
              }`}
            >
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  id={`upload-connected-slide-${mode}`}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleScreenshotUpload("connected", e)}
                  className="sr-only"
                />
                <img
                  src="/examples/twin-connected-slide.jpg"
                  alt="Example how you're connected slide"
                  className="h-14 w-8 shrink-0 rounded-lg border border-white/15 object-cover"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#76d7ea]">
                    <span className="flex items-center gap-1.5">
                      {loadingSlot === "connected" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : slotStatus.connected.state === "done" ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <ImageUp className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {mode === "search"
                          ? "2. How You're Connected"
                          : "Auto-fill Genre & Artists"}
                      </span>
                    </span>
                    {slotStatus.connected.state !== "idle" && (
                      <span className="text-[10px] font-medium underline opacity-80">
                        Re-upload
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
                    {slotStatus.connected.note ? (
                      slotStatus.connected.note
                    ) : (
                      <>
                        Upload the{" "}
                        <strong className="text-[var(--text-primary)]">
                          &ldquo;How you&rsquo;re connected&rdquo;
                        </strong>{" "}
                        slide.
                      </>
                    )}
                  </p>
                </div>
              </label>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewSlide("connected")}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1c221d] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[#242b25] hover:text-[var(--text-primary)]"
                >
                  <Eye className="h-3 w-3" />
                  <span>See example</span>
                </button>
                <label
                  htmlFor={`upload-connected-slide-${mode}`}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#76d7ea]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#76d7ea] transition-colors hover:bg-[#76d7ea]/25"
                >
                  <ImageUp className="h-3 w-3" />
                  <span>{slotStatus.connected.state !== "idle" ? "Replace photo" : "Click to upload"}</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        <div className="mb-6">
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            City {mode === "search" ? "(or nearby)" : ""}
          </label>
          <CityAutocomplete value={city} onChange={setCity} />
        </div>

        {/* Age + Joined Spotify */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                {mode === "onboarding" ? "Age on Spotify (18+)" : "Age (18+)"}
              </label>
              {mode === "onboarding" && (
                <a
                  href="https://www.spotify.com/account/profile/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-[#76d7ea] hover:underline"
                >
                  Check Spotify DOB ↗
                </a>
              )}
            </div>
            <input
              type="number"
              min={18}
              max={99}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              placeholder="e.g. 24"
              className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Joined Spotify {mode === "onboarding" ? "(optional if unknown)" : ""}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {/* Custom Month Dropdown (no native OS full-screen radio popup) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setMonthOpen((v) => !v);
                    setYearOpen(false);
                  }}
                  className="flex min-h-[46px] w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--border-focus)] focus:outline-none"
                >
                  <span className={`truncate ${joinMonth ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"}`}>
                    {selectedMonthLabel}
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                </button>
                {monthOpen && (
                  <div className="absolute z-30 mt-1.5 max-h-56 w-full overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] p-1 shadow-2xl">
                    {MONTHS.map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => {
                          setJoinMonth(String(m.value));
                          setMonthOpen(false);
                        }}
                        className={`flex min-h-[38px] w-full items-center rounded-lg px-3 text-left text-xs ${
                          joinMonth === String(m.value)
                            ? "bg-[#ddf279] font-semibold text-[#0c0f0d]"
                            : "text-[var(--text-primary)] hover:bg-[#242b25]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Custom Year Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setYearOpen((v) => !v);
                    setMonthOpen(false);
                  }}
                  className="flex min-h-[46px] w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--border-focus)] focus:outline-none"
                >
                  <span className={`truncate ${joinYear ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"}`}>
                    {joinYear || "Year"}
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                </button>
                {yearOpen && (
                  <div className="absolute z-30 mt-1.5 max-h-56 w-full overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] p-1 shadow-2xl">
                    {YEARS.map((y) => (
                      <button
                        key={y}
                        type="button"
                        onClick={() => {
                          setJoinYear(String(y));
                          setYearOpen(false);
                        }}
                        className={`flex min-h-[38px] w-full items-center rounded-lg px-3 text-left text-xs ${
                          joinYear === String(y)
                            ? "bg-[#ddf279] font-semibold text-[#0c0f0d]"
                            : "text-[var(--text-primary)] hover:bg-[#242b25]"
                        }`}
                      >
                        {y}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Custom Zodiac Pill Grid */}
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between">
            <label className="text-xs font-medium text-[var(--text-secondary)]">Star sign</label>
            {zodiac && (
              <button
                type="button"
                onClick={() => setZodiac("")}
                className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Clear
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {ZODIAC_SIGNS.map((sign) => {
              const active = zodiac === sign;
              return (
                <button
                  key={sign}
                  type="button"
                  onClick={() => setZodiac(active ? "" : sign)}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-medium transition-all ${
                    active
                      ? "border-[#ddf279] bg-[#ddf279]/15 text-[#ddf279]"
                      : "border-[var(--border-subtle)] bg-[#1c221d] text-[var(--text-secondary)] hover:bg-[#242b25] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span className="text-sm leading-none">{ZODIAC_GLYPHS[sign]}</span>
                  <span>{sign}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Listening Time Chips */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="text-xs font-medium text-[var(--text-secondary)]">
              Usually listens {mode === "onboarding" ? "(optional)" : ""}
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
            <div className="flex flex-wrap gap-2">
              {LISTEN_TIMES.map((t) => {
                const active = listenTime === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setListenTime(active ? "" : t)}
                    className={`min-h-[40px] rounded-full border px-4 text-xs font-medium transition-all ${
                      active
                        ? "border-[#ddf279] bg-[#ddf279] font-semibold text-[#0c0f0d]"
                        : "border-[var(--border-subtle)] bg-[#1c221d] text-[var(--text-secondary)] hover:bg-[#242b25] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          )}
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

      {error &&
        (errorLink ? (
          <Link
            href={errorLink.href}
            className="flex flex-col gap-3 rounded-xl border border-[#f27d52]/50 bg-[#f27d52]/15 px-4 py-3 text-sm text-[#f27d52] transition-colors hover:bg-[#f27d52]/25 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="leading-snug">{error}</span>
            <span className="inline-flex w-full shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-[#ddf279] px-4 py-2 text-xs font-semibold text-[#0c0f0d] sm:w-auto sm:py-1.5">
              {errorLink.label}
            </span>
          </Link>
        ) : (
          <div className="space-y-1.5 rounded-xl border border-[#f27d52]/40 bg-[#f27d52]/10 px-4 py-3 text-sm text-[#f27d52]">
            <p>{error}</p>
            {errorHint && (
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{errorHint}</p>
            )}
          </div>
        ))}

      <button
        type="submit"
        disabled={isSubmitting}
        className="flex min-h-[50px] w-full items-center justify-center rounded-full bg-[#ddf279] px-6 text-sm font-semibold text-[#0c0f0d] transition-transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
      >
        {isSubmitting ? "Working..." : submitLabel}
      </button>

      {previewSlide && (
        <div
          onClick={closePreview}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[90dvh] w-full max-w-sm flex-col items-center gap-3 rounded-2xl border border-white/15 bg-[#141815] p-4 shadow-2xl"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                {previewSlide === "info"
                  ? "Upload a screenshot like this (Twin's Info)"
                  : "Upload a screenshot like this (How You're Connected)"}
              </p>
              <button
                type="button"
                onClick={closePreview}
                aria-label="Close example"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#1c221d] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={
                previewSlide === "info"
                  ? "/examples/twin-info-slide.jpg"
                  : "/examples/twin-connected-slide.jpg"
              }
              alt="Wrapped slide example"
              className="max-h-[70dvh] w-auto rounded-xl border border-white/10 object-contain"
            />
          </div>
        </div>
      )}
    </form>
  );
}
