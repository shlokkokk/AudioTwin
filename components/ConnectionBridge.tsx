"use client";

import { useState } from "react";
import { TwinOrb } from "./TwinOrb";

export function ConnectionBridge() {
  const [active, setActive] = useState(false);

  return (
    <div
      onMouseEnter={() => setActive(true)}
      onMouseLeave={() => setActive(false)}
      onClick={() => setActive((v) => !v)}
      className="group relative flex cursor-pointer items-center justify-between gap-4 rounded-3xl border border-white/[0.08] bg-[#121613] p-5 sm:p-7"
    >
      {/* Subtle thermal top hairline */}
      <div
        className="pointer-events-none absolute inset-x-6 top-0 h-px opacity-60"
        style={{
          background:
            "linear-gradient(90deg, transparent, #ddf279, #76d7ea, #f27d52, transparent)",
        }}
      />

      <div className="flex flex-col items-center gap-2 text-center">
        <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[#1a201b] ring-1 ring-[#ddf279]/40 sm:h-14 sm:w-14">
          <span className="text-xs font-semibold text-[#ddf279]">YOU</span>
        </div>
        <span className="text-[11px] text-[var(--text-muted)]">Mumbai • 24</span>
      </div>

      {/* Animated iridescent signal beam */}
      <div className="relative flex flex-1 flex-col items-center">
        <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[#1d241f]">
          <div
            className={`h-full rounded-full transition-all duration-700 ${
              active ? "w-full opacity-100" : "w-3/4 opacity-80"
            }`}
            style={{
              background:
                "linear-gradient(90deg, #ddf279 0%, #76d7ea 50%, #f27d52 100%)",
            }}
          />
        </div>
        <div className="mt-3 flex items-center gap-2">
          <TwinOrb size="sm" />
          <span className="text-xs font-medium text-[var(--text-primary)]">
            {active ? "14 shared artists • Hindi Pop" : "Tap or hover to sync"}
          </span>
        </div>
      </div>

      <div className="flex flex-col items-center gap-2 text-center">
        <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[#1a201b] ring-1 ring-[#76d7ea]/40 sm:h-14 sm:w-14">
          <span className="text-xs font-semibold text-[#76d7ea]">TWIN</span>
        </div>
        <span className="text-[11px] text-[var(--text-muted)]">Port Louis • 33</span>
      </div>
    </div>
  );
}
