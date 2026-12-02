import { APP_CONFIG } from "@/lib/config";

export default function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <h1
        className="text-title font-bold text-[var(--text-primary)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        How {APP_CONFIG.name} works
      </h1>
      <div className="space-y-4 text-sm leading-relaxed text-[var(--text-secondary)]">
        <p>
          Spotify Wrapped 2026 introduced an &ldquo;Audio Twin&rdquo; story that pairs you with an
          anonymous listener in another city—showing only their approximate city, age, star sign,
          usual listening time, and when they joined Spotify.
        </p>
        <p>
          Because Spotify provides no way to message or look up your twin, {APP_CONFIG.name} lets
          Wrapped users voluntarily enter their own card details and search for the person on
          their card. Everything on your twin&rsquo;s card is symmetric to what they see about you.
        </p>
        <p>
          <strong>Privacy-first matching:</strong> There is no public directory or browsable list.
          Search runs server-side, returns at most 20 matches, and never reveals fields you
          didn&rsquo;t already know. Your contact handle is only shared after you accept a
          connection request.
        </p>
        <p className="rounded-2xl border border-[var(--border-subtle)] bg-[#141815] p-4 text-xs text-[var(--text-muted)]">
          Disclaimer: {APP_CONFIG.name} is an independent community project and is not affiliated
          with, endorsed by, or connected to Spotify AB.
        </p>
      </div>
    </div>
  );
}
