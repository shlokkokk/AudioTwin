"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { TwinOrb } from "@/components/TwinOrb";
import { APP_CONFIG } from "@/lib/config";

const GOOGLE_ENABLED = process.env.NEXT_PUBLIC_ENABLE_GOOGLE_AUTH === "true";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<string | null>(null);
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

  const handleGoogle = async () => {
    setError(null);
    try {
      const supabase = createClient();
      const { error: authErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (authErr) setError(authErr.message);
    } catch {
      setError("Google sign-in is not configured yet.");
    }
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setStatus(null);
    try {
      const supabase = createClient();
      const { error: authErr } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (authErr) {
        setError(authErr.message);
      } else {
        setStatus("Check your inbox for your sign-in link.");
      }
    } catch {
      setError("Could not send magic link.");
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

        {GOOGLE_ENABLED && (
          <button
            type="button"
            onClick={handleGoogle}
            className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-full border border-[var(--border-subtle)] bg-[#1c221d] px-5 text-sm font-medium text-[var(--text-primary)] hover:bg-[#242b25]"
          >
            Continue with Google
          </button>
        )}

        <div className="my-6 flex items-center gap-3 text-xs text-[var(--text-muted)]">
          <span className="h-px flex-1 bg-[var(--border-subtle)]" />
          <span>or sync across devices via email</span>
          <span className="h-px flex-1 bg-[var(--border-subtle)]" />
        </div>

        <form onSubmit={handleMagicLink} className="space-y-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[46px] w-full items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[#1c221d] text-sm font-medium text-[var(--text-primary)] hover:bg-[#242b25] disabled:opacity-50"
          >
            {loading ? "Sending..." : "Send magic link"}
          </button>
        </form>

        {status && (
          <p className="mt-4 rounded-xl bg-[#ddf279]/10 px-4 py-3 text-xs text-[#ddf279]">
            {status}
          </p>
        )}
        {error && (
          <p className="mt-4 rounded-xl bg-[#f27d52]/10 px-4 py-3 text-xs text-[#f27d52]">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
