import Link from "next/link";
import { APP_CONFIG } from "@/lib/config";

export function Footer() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[#0c0f0d] py-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1.5 text-xs text-[var(--text-muted)]">
          <p className="text-[var(--text-secondary)]">
            {APP_CONFIG.name} — independent community tool for Spotify Wrapped users.
          </p>
          <p>
            Not affiliated with, endorsed by, or connected to Spotify AB. City data by{" "}
            <a
              href="https://www.geonames.org/"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-white/20 underline-offset-2 hover:text-[var(--text-secondary)]"
            >
              GeoNames
            </a>{" "}
            (CC BY 4.0).
          </p>
        </div>

        <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-[var(--text-secondary)]">
          <Link href="/about" className="hover:text-[#ddf279]">
            About
          </Link>
          <Link href="/privacy" className="hover:text-[#ddf279]">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-[#ddf279]">
            Terms
          </Link>
          <Link href="/report" className="hover:text-[#ddf279]">
            Report
          </Link>
        </div>
      </div>
    </footer>
  );
}
