import Link from "next/link";
import { ArrowRight, Lock, Radio, Sparkles } from "lucide-react";
import { APP_CONFIG } from "@/lib/config";
import { ThermalGlobe } from "@/components/ThermalGlobe";
import { TwinOrb } from "@/components/TwinOrb";
import { ConnectionBridge } from "@/components/ConnectionBridge";

export default function HomePage() {
  return (
    <div className="relative overflow-hidden">
      {/* Ambient thermal halo behind hero */}
      <div className="ambient-halo pointer-events-none absolute inset-x-0 top-0 h-[90vh]" />

      {/* Hero Section */}
      <section className="relative mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-4 pb-16 pt-10 sm:px-6 md:grid-cols-12 md:gap-10 md:pb-24 md:pt-16">
        <div className="order-2 space-y-6 md:order-1 md:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[#141815]/90 px-3.5 py-1.5 text-xs text-[var(--text-secondary)] backdrop-blur-sm">
            <Radio className="h-3.5 w-3.5 text-[#ddf279]" />
            <span>Wrapped {APP_CONFIG.wrappedYear} Audio Twin Finder</span>
          </div>

          <h1
            className="text-hero font-bold tracking-tight text-[var(--text-primary)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Spotify gave you a twin.{" "}
            <span className="bg-gradient-to-r from-[#ddf279] via-[#76d7ea] to-[#f27d52] bg-clip-text text-transparent">
              Then gave you no way to say hi.
            </span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
            Your Wrapped Audio Twin card only shows their city, age, star sign, listening time,
            and join date. Enter what your card says—and add your own—so the two of you can
            actually cross paths.
          </p>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
            <Link
              href="/search"
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[#ddf279] px-7 text-sm font-semibold text-[#0c0f0d] transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              Find your twin
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/onboarding"
              className="inline-flex min-h-[52px] items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[#141815] px-7 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[#1c221d]"
            >
              Add your card first
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-[#76d7ea]" />
              No public directory
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#ddf279]" />
              Handles hidden until mutual accept
            </span>
            <span>18+ only</span>
          </div>
        </div>

        {/* 3D Interactive Thermal Globe + Concentric Pulse Rings */}
        <div className="order-1 mx-auto w-full max-w-[340px] sm:max-w-[420px] md:order-2 md:col-span-5 md:max-w-none">
          <div className="relative flex items-center justify-center">
            <div className="pointer-events-none absolute inset-4 rounded-full border border-[#ddf279]/10" />
            <div className="pointer-events-none absolute -inset-2 rounded-full border border-[#76d7ea]/10" />
            <ThermalGlobe />
            <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
              <span className="rounded-full border border-white/10 bg-[#0c0f0d]/80 px-3 py-1 text-[11px] text-[var(--text-muted)] backdrop-blur-md">
                Drag to spin
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Dual-Node Signal Bridge */}
      <section className="mx-auto w-full max-w-4xl px-4 pb-16 sm:px-6">
        <ConnectionBridge />
      </section>

      {/* Editorial How-It-Works Strip */}
      <section className="border-t border-[var(--border-subtle)] bg-[#101411]">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="mb-10 flex items-center gap-3">
            <TwinOrb size="sm" />
            <h2
              className="text-title font-bold text-[var(--text-primary)]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Symmetric by design
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-10">
            <div className="space-y-2 border-l border-[var(--border-subtle)] pl-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#ddf279]">01</p>
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                Mirror your own card
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Everything on your twin&rsquo;s card is also shown to them about you. Add your
                city, age, star sign, listening time, and join date so they can find you too.
              </p>
            </div>

            <div className="space-y-2 border-l border-[var(--border-subtle)] pl-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#76d7ea]">02</p>
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                Search with card clues
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Results never expose unmatched fields or let strangers browse profiles. If your twin
                hasn&rsquo;t joined yet, save the search and get an alert when they do.
              </p>
            </div>

            <div className="space-y-2 border-l border-[var(--border-subtle)] pl-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#f27d52]">03</p>
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                Verify &amp; reveal handles
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Include your shared top artists count from the &ldquo;How you&rsquo;re
                connected&rdquo; slide. Contact handles only unlock when both sides accept.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
