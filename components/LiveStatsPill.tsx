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
    <div className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-full border border-[var(--border-subtle)] bg-[#141815]/90 px-4 py-1.5 text-xs text-[var(--text-secondary)]">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-[#ddf279]" />
        <strong className="text-[var(--text-primary)]">{stats.total_profiles}</strong> twins active
      </span>
      <span className="text-[var(--text-muted)]">•</span>
      <span>
        <strong className="text-[var(--text-primary)]">{stats.total_countries}</strong> countries
      </span>
      {stats.total_connections > 0 && (
        <>
          <span className="text-[var(--text-muted)]">•</span>
          <span>
            <strong className="text-[#76d7ea]">{stats.total_connections}</strong> connected
          </span>
        </>
      )}
    </div>
  );
}
