"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { TwinOrb } from "./TwinOrb";

export function WelcomeBanner() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (pathname === "/login" || pathname === "/onboarding") {
      setVisible(false);
      return;
    }

    if (typeof window !== "undefined" && localStorage.getItem("audiotwin_welcome_dismissed")) {
      return;
    }

    let mounted = true;
    (async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (mounted && !user) {
          setVisible(true);
        }
      } catch {
        // ignore if env missing
      }
    })();

    return () => {
      mounted = false;
    };
  }, [pathname]);

  const dismiss = () => {
    setVisible(false);
    if (typeof window !== "undefined") {
      localStorage.setItem("audiotwin_welcome_dismissed", "1");
    }
  };

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-4 z-40 mx-auto w-[calc(100%-2rem)] max-w-md sm:left-auto sm:right-6 sm:mx-0">
      <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-[#141815]/95 p-4 shadow-2xl backdrop-blur-xl sm:p-5">
        <div
          className="pointer-events-none absolute inset-x-6 top-0 h-px"
          style={{
            background:
              "linear-gradient(90deg, transparent, #ddf279, #76d7ea, #f27d52, transparent)",
          }}
        />
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss welcome banner"
          className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[#1c221d] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3.5 pr-6">
          <TwinOrb size="sm" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Find your Wrapped twin in 1 tap
            </p>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Start freely on this device—no email, password, or Spotify login required.
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <Link
            href="/login"
            onClick={dismiss}
            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#ddf279] px-4 text-xs font-semibold text-[#0c0f0d] transition-transform hover:scale-[1.01] active:scale-[0.99]"
          >
            Start free now
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
