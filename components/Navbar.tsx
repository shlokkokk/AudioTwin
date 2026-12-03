"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronLeft, Menu, X } from "lucide-react";
import { APP_CONFIG } from "@/lib/config";
import { createClient } from "@/lib/supabase/client";
import { syncPushSubscription } from "@/lib/push/subscribeClient";
import { TwinOrb } from "./TwinOrb";

const NAV_LINKS = [
  { href: "/search", label: "Search" },
  { href: "/connections", label: "Connections" },
  { href: "/settings", label: "My Card" },
  { href: "/about", label: "How it works" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showBroadcast, setShowBroadcast] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!localStorage.getItem("audiotwin_broadcast_v2")) {
      setShowBroadcast(true);
      const timer = setTimeout(() => {
        setShowBroadcast(false);
        localStorage.setItem("audiotwin_broadcast_v2", "1");
      }, 10000);
      return () => clearTimeout(timer);
    }
  }, []);

  const dismissBroadcast = () => {
    setShowBroadcast(false);
    if (typeof window !== "undefined") {
      localStorage.setItem("audiotwin_broadcast_v2", "1");
    }
  };
  const [authState, setAuthState] = useState<{
    checked: boolean;
    signedIn: boolean;
    username: string | null;
    alertCount: number;
  }>({ checked: false, signedIn: false, username: null, alertCount: 0 });

  useEffect(() => {
    let mounted = true;
    let unsubscribe: (() => void) | undefined;

    const loadAuth = async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!mounted) return;
        if (!user) {
          setAuthState({ checked: true, signedIn: false, username: null, alertCount: 0 });
          return;
        }
        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted" &&
          !sessionStorage.getItem("audiotwin_push_synced")
        ) {
          void syncPushSubscription().then((ok) => {
            if (ok) sessionStorage.setItem("audiotwin_push_synced", "1");
          });
        }
        const [profRes, notifRes] = await Promise.all([
          fetch("/api/profile"),
          fetch("/api/notifications"),
        ]);
        const data = profRes.ok
          ? ((await profRes.json()) as { profile?: { username?: string } })
          : null;
        const notif = notifRes.ok
          ? ((await notifRes.json()) as {
              incomingCount?: number;
              acceptedCount?: number;
              radarMatchesCount?: number;
            })
          : null;
        if (!mounted) return;
        const totalAlerts =
          (notif?.incomingCount ?? 0) +
          (notif?.acceptedCount ?? 0) +
          (notif?.radarMatchesCount ?? 0);
        setAuthState({
          checked: true,
          signedIn: true,
          username: data?.profile?.username ?? null,
          alertCount: totalAlerts,
        });

        if (typeof window !== "undefined") {
          const prev = Number(localStorage.getItem("audiotwin_last_alerts") ?? "0");
          if (totalAlerts > prev) {
            const msg = "New twin request, acceptance, or Twin Radar match!";
            setToast(msg);
            setTimeout(() => setToast(null), 6000);
            if ("Notification" in window && Notification.permission === "granted") {
              try {
                const n = new Notification("AudioTwin — New Twin Activity", { body: msg });
                n.onclick = () => {
                  window.focus();
                  router.push("/connections");
                };
              } catch {
                // Some mobile browsers require ServiceWorker; in-app toast handles it
              }
            }
          }
          localStorage.setItem("audiotwin_last_alerts", String(totalAlerts));
        }
      } catch {
        if (mounted) {
          setAuthState({ checked: true, signedIn: false, username: null, alertCount: 0 });
        }
      }
    };

    loadAuth();

    try {
      const supabase = createClient();
      const { data: sub } = supabase.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
          loadAuth();
        }
      });
      unsubscribe = () => sub.subscription.unsubscribe();
    } catch {
      // ignore when env missing
    }

    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, [pathname]);

  const handleBack = () => {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };

  const ctaHref = !authState.signedIn
    ? "/login"
    : authState.username
    ? "/settings"
    : "/onboarding";

  const ctaLabel = !authState.signedIn
    ? "Log in"
    : authState.username
    ? `@${authState.username}`
    : "Add your card";

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[#0c0f0d]/85 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5 sm:gap-3">
          {pathname !== "/" && (
            <>
              <button
                type="button"
                onClick={handleBack}
                aria-label="Go back"
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-white/10 bg-[#141815] pl-2 pr-3 text-xs font-medium text-[var(--text-secondary)] transition-all hover:border-[#ddf279]/40 hover:bg-[#1c221d] hover:text-[#ddf279] active:scale-95"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
              <span className="h-4 w-px bg-white/10" aria-hidden="true" />
            </>
          )}

          <Link
            href="/"
            className="flex items-center gap-2.5 text-[var(--text-primary)] transition-opacity hover:opacity-85"
          >
            <TwinOrb size="sm" />
            <span
              className="text-lg font-bold tracking-tight"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {APP_CONFIG.name}
            </span>
          </Link>
        </div>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#1c221d] text-[#ddf279]"
                    : "text-[var(--text-secondary)] hover:bg-[#141815] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{item.label}</span>
                {item.href === "/connections" && authState.alertCount > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#ddf279] px-1.5 text-[11px] font-bold text-[#0c0f0d]">
                    {authState.alertCount}
                  </span>
                )}
              </Link>
            );
          })}
          {authState.checked ? (
            <Link
              href={ctaHref}
              className={`ml-2 rounded-full px-4 py-2 text-sm font-semibold transition-transform hover:scale-[1.02] active:scale-[0.98] ${
                authState.username
                  ? "border border-[#ddf279]/35 bg-[#141815] text-[#ddf279]"
                  : "bg-[#ddf279] text-[#0c0f0d]"
              }`}
            >
              {ctaLabel}
            </Link>
          ) : (
            <div
              aria-hidden="true"
              className="ml-2 h-9 w-24 animate-pulse rounded-full bg-[#1c221d]"
            />
          )}
        </nav>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[#141815] md:hidden"
          aria-label="Toggle navigation menu"
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      <div
        className={`overflow-hidden border-t border-[var(--border-subtle)] bg-[#141815] transition-all duration-300 ease-out md:hidden ${
          open ? "max-h-96 opacity-100" : "max-h-0 border-t-transparent opacity-0"
        }`}
      >
        <div
          className={`flex flex-col gap-1.5 px-4 py-4 transition-transform duration-300 ease-out ${
            open ? "translate-y-0" : "-translate-y-2"
          }`}
        >
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`flex min-h-[44px] items-center justify-between rounded-xl px-4 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#1c221d] text-[#ddf279]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{item.label}</span>
                {item.href === "/connections" && authState.alertCount > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#ddf279] px-1.5 text-[11px] font-bold text-[#0c0f0d]">
                    {authState.alertCount}
                  </span>
                )}
              </Link>
            );
          })}
          {authState.checked && (
            <Link
              href={ctaHref}
              onClick={() => setOpen(false)}
              className={`mt-2 flex min-h-[44px] items-center justify-center rounded-full text-sm font-semibold ${
                authState.username
                  ? "border border-[#ddf279]/35 bg-[#1c221d] text-[#ddf279]"
                  : "bg-[#ddf279] text-[#0c0f0d]"
              }`}
            >
              {ctaLabel}
            </Link>
          )}
        </div>
      </div>
      {showBroadcast && (
        <div className="flex items-center justify-between gap-3 border-t border-[#76d7ea]/25 bg-[#101614] px-4 py-2 text-xs text-[#76d7ea] sm:px-6">
          <span className="mx-auto text-center">
            <strong>Back online:</strong> Live Twin Radar matches are active again, check{" "}
            <Link href="/connections" onClick={dismissBroadcast} className="underline">
              Connections
            </Link>{" "}
            or Search!
          </span>
          <button
            type="button"
            onClick={dismissBroadcast}
            aria-label="Dismiss update notice"
            className="shrink-0 rounded-full p-1 text-[#76d7ea]/80 hover:bg-[#1c221d] hover:text-[#76d7ea]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {toast && (
        <div className="border-t border-[#ddf279]/30 bg-[#141815] px-4 py-2.5 text-center text-xs text-[#ddf279]">
          <Link href="/connections" onClick={() => setToast(null)} className="hover:underline">
            {toast} Tap to view →
          </Link>
        </div>
      )}
    </header>
  );
}
