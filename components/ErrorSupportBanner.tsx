"use client";

import { useEffect, useState } from "react";
import { Mail, X } from "lucide-react";

export function notifyErrorCount(message: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("audiotwin:error", { detail: message }));
}

export function ErrorSupportBanner() {
  const [visible, setVisible] = useState(false);
  const [lastError, setLastError] = useState("");

  useEffect(() => {
    const onError = (e: Event) => {
      if (sessionStorage.getItem("audiotwin_support_dismissed")) return;
      const detail = (e as CustomEvent<string>).detail || "Unknown error";
      const nextCount = Number(sessionStorage.getItem("audiotwin_err_count") ?? "0") + 1;
      sessionStorage.setItem("audiotwin_err_count", String(nextCount));
      setLastError(detail);
      if (nextCount >= 3) {
        setVisible(true);
      }
    };

    window.addEventListener("audiotwin:error", onError);
    return () => window.removeEventListener("audiotwin:error", onError);
  }, []);

  const dismiss = () => {
    setVisible(false);
    sessionStorage.setItem("audiotwin_support_dismissed", "1");
  };

  if (!visible) return null;

  const page = typeof window !== "undefined" ? window.location.pathname : "/";
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const subject = encodeURIComponent(`AudioTwin Bug Report (${page})`);
  const body = encodeURIComponent(
    `Hey Shlok,\n\nI ran into an issue on AudioTwin:\n\nPage: ${page}\nError: ${lastError}\nDevice: ${ua}\n\nDetails:\n`
  );
  const mailtoHref = `mailto:shlokshah412@gmail.com?subject=${subject}&body=${body}`;

  return (
    <div className="fixed inset-x-0 top-16 z-50 mx-auto w-[calc(100%-2rem)] max-w-lg">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#f27d52]/40 bg-[#141815]/95 px-4 py-3 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <Mail className="h-4 w-4 shrink-0 text-[#f27d52]" />
          <p className="text-xs text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)]">Hitting repeated errors?</strong> Email
            me and I&rsquo;ll fix it fast.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <a
            href={mailtoHref}
            className="rounded-full bg-[#ddf279] px-3.5 py-1.5 text-xs font-semibold text-[#0c0f0d] hover:opacity-90"
          >
            Email Shlok →
          </a>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss support notice"
            className="rounded-full p-1 text-[var(--text-muted)] hover:bg-[#1c221d] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
