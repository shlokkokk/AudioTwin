"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, X } from "lucide-react";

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
    `Hey there,\n\nI ran into a quick issue on AudioTwin:\n\nPage: ${page}\nError: ${lastError}\nDevice: ${ua}\n\nDetails:\n`
  );
  const mailtoHref = `mailto:shlokshah412@gmail.com?subject=${subject}&body=${body}`;

  return (
    <div className="fixed inset-x-0 top-16 z-50 mx-auto w-[calc(100%-2rem)] max-w-lg">
      <div className="relative overflow-hidden rounded-2xl border border-white/10 border-l-2 border-l-[#f27d52] bg-[#141815]/95 p-4 shadow-2xl backdrop-blur-xl sm:p-5">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss support notice"
          className="absolute right-3.5 top-3.5 inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#1c221d] text-[var(--text-secondary)] transition-colors hover:bg-[#242b25] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="pr-11 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
          <strong className="text-[var(--text-primary)]">Running into trouble?</strong> Drop a quick
          note and we&rsquo;ll get it sorted for you fast.
        </p>

        <div className="mt-3.5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={dismiss}
            className="inline-flex min-h-[38px] items-center rounded-xl px-3.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[#1c221d] hover:text-[var(--text-primary)]"
          >
            Dismiss
          </button>
          <a
            href={mailtoHref}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#ddf279] px-4 text-xs font-semibold text-[#0c0f0d] transition-opacity hover:opacity-90"
          >
            <span>Email developer</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
