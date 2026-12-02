"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { TwinOrb } from "@/components/TwinOrb";
import { APP_CONFIG } from "@/lib/config";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleInstantSession = async () => {
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: authErr } = await supabase.auth.signInAnonymously();
      if (authErr) {
        setError(authErr.message);
        return;
      }
      const res = await fetch("/api/profile");
      const data = res.ok ? ((await res.json()) as { profile?: unknown }) : null;
      router.push(data?.profile ? "/search" : "/onboarding");
    } catch {
      setError("Could not start session. Make sure Anonymous Sign-Ins are enabled in Supabase.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75dvh] w-full max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[#141815] p-6 sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <TwinOrb size="md" />
          <h1
            className="mt-4 text-2xl font-bold text-[var(--text-primary)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Enter {APP_CONFIG.name}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Saved to your device so you can search, connect, and protect your card.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleInstantSession}
          className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-full bg-[#ddf279] px-5 text-sm font-semibold text-[#0c0f0d] transition-transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
        >
          {loading ? "Starting..." : "Continue instantly (this device)"}
        </button>

        <div className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[#101411] px-4 py-3 text-center text-xs text-[var(--text-muted)]">
          Cross-device sync (Google &amp; Email sign-in) —{" "}
          <span className="text-[#76d7ea]">coming soon</span>
        </div>

        {error && (
          <p className="mt-4 rounded-xl bg-[#f27d52]/10 px-4 py-3 text-xs text-[#f27d52]">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
