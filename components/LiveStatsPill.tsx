"use client";

import { useEffect, useState } from "react";

interface PublicStats {
  total_profiles: number;
  total_countries: number;
  total_connections: number;
}

export function LiveStatsPill() {
  const [stats, setStats] = useState<PublicStats | null>(null);

  useEffect(() => {
    fetch("/api/stats")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: PublicStats | null) => {
        if (d && d.total_profiles > 0) setStats(d);
      })
      .catch(() => {});
  }, []);

  if (!stats) return null;

  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#141815]/90 px-3.5 py-1.5 text-xs text-[var(--text-secondary)]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#ddf279]" />
      <span>
        <strong className="text-[var(--text-primary)]">{stats.total_profiles}</strong> twins across{" "}
        <strong className="text-[var(--text-primary)]">{stats.total_countries}</strong> countries
        {stats.total_connections > 0 && (
          <>
            {" "}
            • <strong className="text-[#76d7ea]">{stats.total_connections}</strong> connected
          </>
        )}
      </span>
    </div>
  );
}
