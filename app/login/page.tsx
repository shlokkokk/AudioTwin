"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { TwinOrb } from "@/components/TwinOrb";
import { APP_CONFIG } from "@/lib/config";
import { notifyErrorCount } from "@/components/ErrorSupportBanner";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loadingMode, setLoadingMode] = useState<"instant" | "google" | null>(null);

  const handleInstantSession = async () => {
    setError(null);
    setLoadingMode("instant");
    try {
      const supabase = createClient();
      const { error: authErr } = await supabase.auth.signInAnonymously();
      if (authErr) {
        setError(authErr.message);
        notifyErrorCount(authErr.message);
        return;
      }
      const res = await fetch("/api/profile");
      const data = res.ok ? ((await res.json()) as { profile?: unknown }) : null;
      router.push(data?.profile ? "/search" : "/onboarding");
    } catch {
      setError("Could not start session. Make sure Anonymous Sign-Ins are enabled in Supabase.");
    } finally {
      setLoadingMode(null);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setLoadingMode("google");
    try {
      const supabase = createClient();
      const { error: authErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (authErr) {
        setError(authErr.message);
        notifyErrorCount(authErr.message);
        setLoadingMode(null);
      }
    } catch {
      setError("Could not start Google sign-in.");
      setLoadingMode(null);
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
            Start in 1 tap on this device, or use Google to sync across devices.
          </p>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            disabled={loadingMode !== null}
            onClick={handleInstantSession}
            className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-full bg-[#ddf279] px-5 text-sm font-semibold text-[#0c0f0d] transition-transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
          >
            {loadingMode === "instant" ? "Starting..." : "Continue instantly (this device)"}
          </button>

          <button
            type="button"
            disabled={loadingMode !== null}
            onClick={handleGoogle}
            className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-full border border-[var(--border-subtle)] bg-[#1c221d] px-5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[#242b25] disabled:opacity-50"
          >
            {loadingMode === "google" ? "Opening Google..." : "Continue with Google"}
          </button>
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
