"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CONTACT_TYPES } from "@/lib/config";
import { TwinCardForm, type TwinCardValues } from "@/components/TwinCardForm";
import type { CityOption } from "@/components/CityAutocomplete";
import { notifyErrorCount } from "@/components/ErrorSupportBanner";

export default function OnboardingPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [contactType, setContactType] = useState("instagram");
  const [contactValue, setContactValue] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [searchable, setSearchable] = useState(true);
  const [initialValues, setInitialValues] = useState<Partial<TwinCardValues> | undefined>(
    undefined
  );
  const [formKey, setFormKey] = useState("new");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorHint, setErrorHint] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const validationTriesRef = useRef(0);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.profile) return;
        const p = d.profile;
        const cityObj: CityOption | null = p.cities
          ? {
              geoname_id: p.cities.geoname_id,
              name: p.cities.name,
              country_code: p.cities.country_code,
              admin1: p.cities.admin1,
              lat: p.cities.lat,
              lng: p.cities.lng,
            }
          : null;

        setUsername(p.username ?? "");
        if (typeof p.searchable === "boolean") setSearchable(p.searchable);
        setAgeConfirmed(true);
        if (d.contact) {
          setContactType(d.contact.type ?? "instagram");
          setContactValue(d.contact.value ?? "");
        }
        setInitialValues({
          city: cityObj,
          age: p.age ? String(p.age) : "",
          zodiac: p.zodiac ?? "",
          listenTime: p.listen_time ?? "",
          joinMonth: p.join_month ? String(p.join_month) : "",
          joinYear: p.join_year ? String(p.join_year) : "",
          topGenre: p.top_genre ?? "",
          topArtistsRaw: Array.isArray(p.top_artists) ? p.top_artists.join(", ") : "",
        });
        setFormKey(`edit-${p.id}`);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (values: TwinCardValues) => {
    setError(null);
    setErrorHint(null);
    if (!values.city) {
      validationTriesRef.current += 1;
      setError("Please select your city from the autocomplete dropdown.");
      if (validationTriesRef.current >= 2) {
        setErrorHint(
          "Type your city (or country), wait a moment for the dropdown list, and tap a suggestion—typing without tapping won't select it."
        );
      }
      return;
    }
    if (!ageConfirmed) {
      validationTriesRef.current += 1;
      setError("You must confirm you are 18 or older.");
      if (validationTriesRef.current >= 2) {
        setErrorHint("Tick the 18+ confirmation checkbox just above the Save button.");
      }
      return;
    }

    setSubmitting(true);
    try {
      const cleanUsername = username.trim().replace(/^@+/, "");
      const topArtists = values.topArtistsRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 5);

      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: cleanUsername,
          age: Number(values.age),
          zodiac: values.zodiac,
          listenTime: values.listenTime || null,
          joinYear: values.joinYear ? Number(values.joinYear) : null,
          joinMonth: values.joinMonth ? Number(values.joinMonth) : null,
          cityId: values.city.geoname_id,
          topGenre: values.topGenre || null,
          topArtists,
          searchable,
          ageConfirmed: true,
          contactType: contactValue.trim() ? contactType : null,
          contactValue: contactValue.trim() || null,
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        if (res.status === 401) {
          setNeedsLogin(true);
          setError("You need to log in first before saving your card.");
        } else {
          setNeedsLogin(false);
          const msg = data.error || "Could not save profile";
          setError(msg);
          if (res.status >= 500) {
            notifyErrorCount(msg);
          } else {
            validationTriesRef.current += 1;
            if (validationTriesRef.current >= 2) {
              setErrorHint(
                "Double-check that your city is selected from the dropdown, your username is 3–20 characters, and age + star sign are filled in."
              );
            }
          }
        }
        return;
      }

      router.push("/search");
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
      <div className="mb-8 space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#ddf279]/30 bg-[#ddf279]/10 px-3 py-1 text-xs font-semibold text-[#ddf279]">
          Step 1 of 2 • Your Profile
        </div>
        <h1
          className="text-title font-bold text-[var(--text-primary)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          First, add your own card
        </h1>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          This page is for <strong className="text-[var(--text-primary)]">your own details</strong>{" "}
          so your twin can match with you. Right after this (Step 2), you&rsquo;ll upload{" "}
          <strong className="text-[var(--text-primary)]">your twin&rsquo;s</strong> Wrapped
          screenshot to search for them.
        </p>
      </div>

      <TwinCardForm
        key={formKey}
        mode="onboarding"
        initialValues={initialValues}
        onSubmit={handleSubmit}
        submitLabel={formKey === "new" ? "Save my card & start searching" : "Update my card"}
        isSubmitting={submitting}
        error={error}
        errorHint={errorHint}
        errorLink={needsLogin ? { href: "/login", label: "Tap here to log in →" } : null}
      >
        <div className="space-y-5 rounded-3xl border border-[var(--border-subtle)] bg-[#141815] p-5 sm:p-6">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              How your twin reaches you
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Your handle stays hidden until you both accept a connection.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Public username (not your real name)
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={20}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. midnight_tabla"
              className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:outline-none"
            />
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
                Where should your twin DM you?
              </label>
              <div className="flex flex-wrap gap-2">
                {CONTACT_TYPES.map((c) => {
                  const active = contactType === c.value;
                  return (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setContactType(c.value)}
                      className={`min-h-[38px] rounded-full border px-4 text-xs font-medium transition-colors ${
                        active
                          ? "border-[#ddf279] bg-[#ddf279] font-semibold text-[#0c0f0d]"
                          : "border-[var(--border-subtle)] bg-[#1c221d] text-[var(--text-secondary)] hover:bg-[#242b25]"
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Your {CONTACT_TYPES.find((c) => c.value === contactType)?.label ?? "contact"} handle
              </label>
              <input
                type="text"
                maxLength={80}
                value={contactValue}
                onChange={(e) => setContactValue(e.target.value)}
                placeholder={
                  CONTACT_TYPES.find((c) => c.value === contactType)?.placeholder ?? "@yourhandle"
                }
                className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 pt-1 text-xs text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={ageConfirmed}
              onChange={(e) => setAgeConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#ddf279]"
            />
            <span>
              I confirm I am <strong>18 years or older</strong> and consent to storing my Wrapped
              card details to find my Audio Twin (deletable anytime in one click).
            </span>
          </label>
        </div>
      </TwinCardForm>
    </div>
  );
}
