"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CONTACT_TYPES } from "@/lib/config";
import { TwinCardForm, type TwinCardValues } from "@/components/TwinCardForm";

export default function OnboardingPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [contactType, setContactType] = useState("instagram");
  const [contactValue, setContactValue] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (values: TwinCardValues) => {
    setError(null);
    if (!values.city) {
      setError("Please select your city from the autocomplete dropdown.");
      return;
    }
    if (!ageConfirmed) {
      setError("You must confirm you are 18 or older.");
      return;
    }

    setSubmitting(true);
    try {
      const topArtists = values.topArtistsRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 5);

      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          age: Number(values.age),
          zodiac: values.zodiac,
          listenTime: values.listenTime || null,
          joinYear: values.joinYear ? Number(values.joinYear) : null,
          joinMonth: values.joinMonth ? Number(values.joinMonth) : null,
          cityId: values.city.geoname_id,
          topGenre: values.topGenre || null,
          topArtists,
          searchable: true,
          ageConfirmed: true,
          contactType: contactValue.trim() ? contactType : null,
          contactValue: contactValue.trim() || null,
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not save profile");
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
      <div className="mb-8 space-y-2">
        <h1
          className="text-title font-bold text-[var(--text-primary)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Add your own card
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Enter your details exactly as your audio twin would see them on their Wrapped card.
        </p>
      </div>

      <TwinCardForm
        mode="onboarding"
        onSubmit={handleSubmit}
        submitLabel="Save my card & start searching"
        isSubmitting={submitting}
        error={error}
      >
        <div className="space-y-4 rounded-3xl border border-[var(--border-subtle)] bg-[#141815] p-5 sm:p-6">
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Contact platform
              </label>
              <select
                value={contactType}
                onChange={(e) => setContactType(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--border-focus)] focus:outline-none"
              >
                {CONTACT_TYPES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Contact handle (revealed ONLY after you accept a match)
              </label>
              <input
                type="text"
                maxLength={80}
                value={contactValue}
                onChange={(e) => setContactValue(e.target.value)}
                placeholder="@yourhandle"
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
