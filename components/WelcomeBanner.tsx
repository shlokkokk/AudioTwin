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
      <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-[#141815]/95 p-5 shadow-2xl backdrop-blur-xl">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
          style={{
            background:
              "linear-gradient(90deg, #ddf279 0%, #76d7ea 50%, #f27d52 100%)",
          }}
        />
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss welcome banner"
          className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[#1c221d] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3.5 pr-6">
          <TwinOrb size="sm" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Log in first in one tap
            </p>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Sign in on this device (or with Google) before adding your card—no password needed.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <Link
            href="/login"
            onClick={dismiss}
            className="inline-flex min-h-[44px] w-full items-center justify-between rounded-xl bg-[#ddf279] px-4 text-xs font-semibold text-[#0c0f0d] transition-transform hover:scale-[1.01] active:scale-[0.99]"
          >
            <span>Log in free</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
