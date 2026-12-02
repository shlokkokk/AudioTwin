import { APP_CONFIG } from "@/lib/config";

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <h1
        className="text-title font-bold text-[var(--text-primary)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        Privacy Policy
      </h1>
      <div className="space-y-4 text-sm leading-relaxed text-[var(--text-secondary)]">
        <p>
          {APP_CONFIG.name} collects only the minimum fields required to match Wrapped Audio Twin
          cards: a chosen username, approximate city, age (18+), star sign, listening time, join
          month/year, optional genre/artists, an optional contact handle, and your sign-in email.
        </p>
        <p>
          We never collect your real name, exact birth date, phone number, or precise GPS location.
          Your contact handle is stored separately and protected by Row Level Security so only
          mutually accepted connections can view it.
        </p>
        <p>
          Profiles are tied to the Wrapped season and automatically purged after 90 days of
          inactivity. You can pause search visibility or permanently delete your account and all
          associated data at any time from Settings.
        </p>
      </div>
    </div>
  );
}
