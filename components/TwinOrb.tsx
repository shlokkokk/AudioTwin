export function TwinOrb({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const dim =
    size === "sm"
      ? "h-9 w-9"
      : size === "lg"
      ? "h-20 w-20 sm:h-24 sm:w-24"
      : "h-14 w-14";

  return (
    <div className={`relative inline-flex shrink-0 items-center justify-center ${dim}`} aria-hidden="true">
      {/* Iridescent thermal halo ring */}
      <div
        className="animate-orb-slow absolute inset-0 rounded-full opacity-80 blur-[3px]"
        style={{
          background:
            "conic-gradient(from 120deg, #ddf279, #76d7ea, #f27d52, #c59bff, #ddf279)",
        }}
      />
      <div className="relative flex h-[86%] w-[86%] items-center justify-center rounded-full bg-[#101411] ring-1 ring-white/15">
        {/* Dual overlapping audio-twin circles + headphone arc */}
        <svg viewBox="0 0 48 48" className="h-[74%] w-[74%]" fill="none">
          <defs>
            <linearGradient id="twinArc" x1="8" y1="10" x2="40" y2="34" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ddf279" />
              <stop offset="50%" stopColor="#76d7ea" />
              <stop offset="100%" stopColor="#f27d52" />
            </linearGradient>
          </defs>
          {/* Headphone headband arc */}
          <path
            d="M11 24C11 16.2 16.8 10.5 24 10.5C31.2 10.5 37 16.2 37 24"
            stroke="url(#twinArc)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Left twin */}
          <circle cx="19" cy="26" r="8.5" stroke="#ddf279" strokeWidth="2" />
          <circle cx="16.8" cy="24.5" r="1.15" fill="#ddf279" />
          <circle cx="21.2" cy="24.5" r="1.15" fill="#ddf279" />
          <path d="M16.5 28C17.4 29.3 20.6 29.3 21.5 28" stroke="#ddf279" strokeWidth="1.6" strokeLinecap="round" />

          {/* Right twin */}
          <circle cx="29" cy="26" r="8.5" stroke="#76d7ea" strokeWidth="2" />
          <circle cx="26.8" cy="24.5" r="1.15" fill="#76d7ea" />
          <circle cx="31.2" cy="24.5" r="1.15" fill="#76d7ea" />
          <path d="M26.5 28C27.4 29.3 30.6 29.3 31.5 28" stroke="#76d7ea" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}
