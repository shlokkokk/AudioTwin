"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

export default function SettingsPage() {
  const router = useRouter();
  const [searchable, setSearchable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.profile) {
          setSearchable(Boolean(d.profile.searchable));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const toggleSearchable = async () => {
    const next = !searchable;
    setSearchable(next);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ searchable: next }),
    });
    setStatus(res.ok ? (next ? "Profile is visible in searches." : "Profile paused from searches.") : "Could not update.");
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

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-10 sm:px-6">
      <h1
        className="text-title font-bold text-[var(--text-primary)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        Card &amp; Privacy Settings
      </h1>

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
            disabled={loading}
            onClick={toggleSearchable}
            className={`min-h-[40px] rounded-full px-5 text-xs font-semibold transition-colors ${
              searchable
                ? "bg-[#ddf279] text-[#0c0f0d]"
                : "bg-[#1c221d] text-[var(--text-secondary)]"
            }`}
          >
            {searchable ? "Active" : "Paused"}
          </button>
        </div>

        <div className="border-t border-[var(--border-subtle)] pt-4">
          <a
            href="/onboarding"
            className="text-xs font-medium text-[#76d7ea] hover:underline"
          >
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
