"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Loader2 } from "lucide-react";

export interface CityOption {
  geoname_id: number;
  name: string;
  country_code: string;
  admin1?: string | null;
  lat: number;
  lng: number;
}

interface CityAutocompleteProps {
  value: CityOption | null;
  onChange: (city: CityOption | null) => void;
  placeholder?: string;
}

const regionNames =
  typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function"
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

function formatCountry(code: string): string {
  try {
    return regionNames?.of(code.toUpperCase()) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

type CompactCity =
  | [number, string, string, string | null, number, number]
  | [number, string, string, string | null, number, number, string];

type IndexedCity = CityOption & { normName: string; normAscii: string };

function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const COUNTRY_NAME_TO_CODE = (() => {
  const map = new Map<string, string>([
    ["usa", "US"],
    ["u.s.", "US"],
    ["u.s.a.", "US"],
    ["uk", "GB"],
    ["u.k.", "GB"],
    ["england", "GB"],
    ["uae", "AE"],
    ["south korea", "KR"],
    ["korea", "KR"],
    ["russia", "RU"],
    ["vietnam", "VN"],
    ["iran", "IR"],
    ["taiwan", "TW"],
    ["venezuela", "VE"],
    ["bolivia", "BO"],
    ["tanzania", "TZ"],
    ["czech republic", "CZ"],
  ]);
  if (regionNames) {
    for (let a = 65; a <= 90; a++) {
      for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b);
        try {
          const name = regionNames.of(code);
          if (name && name !== code && !name.toLowerCase().includes("unknown")) {
            map.set(normalizeText(name), code);
          }
        } catch {
          // ignore
        }
      }
    }
  }
  return map;
})();

function findCountryCode(query: string): { exact: string | null; prefix: string | null } {
  const lower = normalizeText(query);
  const exact = COUNTRY_NAME_TO_CODE.get(lower) ?? null;
  if (exact) return { exact, prefix: exact };
  if (lower.length >= 4) {
    for (const [name, code] of COUNTRY_NAME_TO_CODE) {
      if (name.startsWith(lower)) return { exact: null, prefix: code };
    }
  }
  return { exact: null, prefix: null };
}

async function fetchShard(url: string): Promise<{ ok: boolean; rows: IndexedCity[] }> {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      return { ok: res.status === 404, rows: [] };
    }
    const rows = (await res.json()) as CompactCity[];
    return {
      ok: true,
      rows: rows.map((r) => ({
        geoname_id: r[0],
        name: r[1],
        country_code: r[2],
        admin1: r[3],
        lat: r[4],
        lng: r[5],
        normName: normalizeText(r[1]),
        normAscii: normalizeText(r[6] ?? r[1]),
      })),
    };
  } catch {
    return { ok: false, rows: [] };
  }
}

async function searchStaticCities(
  rawQuery: string
): Promise<{ ok: boolean; cities: CityOption[] }> {
  const parts = rawQuery.split(",").map((p) => p.trim()).filter(Boolean);
  const cityRaw = parts[0] ?? rawQuery;
  const cityNorm = normalizeText(cityRaw);
  const countryPart = parts[1] ? findCountryCode(parts[1]).prefix : null;

  const prefixKey = cityNorm.replace(/[^a-z0-9]/g, "").slice(0, 2);
  const { exact: exactCountry, prefix: prefixCountry } = findCountryCode(rawQuery);

  const results: CityOption[] = [];
  const seen = new Set<number>();
  const addRows = (rows: IndexedCity[]) => {
    for (const r of rows) {
      if (!seen.has(r.geoname_id)) {
        seen.add(r.geoname_id);
        results.push(r);
        if (results.length >= 10) break;
      }
    }
  };

  let allOk = true;

  if (prefixKey.length === 2) {
    const res = await fetchShard(`/cities/p/${prefixKey}.json`);
    if (!res.ok) allOk = false;
    const matched = res.rows.filter((c) => {
      if (countryPart && c.country_code !== countryPart) return false;
      return c.normName.startsWith(cityNorm) || c.normAscii.startsWith(cityNorm);
    });
    addRows(matched);

    if (results.length === 0 && cityNorm.length >= 3) {
      const sub = res.rows.filter((c) => {
        if (countryPart && c.country_code !== countryPart) return false;
        return c.normName.includes(cityNorm) || c.normAscii.includes(cityNorm);
      });
      addRows(sub);
    }
  } else {
    allOk = false;
  }

  const countryToFetch = !countryPart
    ? exactCountry ?? (results.length === 0 ? prefixCountry : null)
    : null;
  if (countryToFetch && results.length < 10) {
    const cRes = await fetchShard(`/cities/c/${countryToFetch}.json`);
    if (!cRes.ok) allOk = false;
    addRows(cRes.rows);
  }

  return { ok: allOk, cities: results.slice(0, 10) };
}

export function CityAutocomplete({
  value,
  onChange,
  placeholder = "e.g. Port Louis, Mumbai, London",
}: CityAutocompleteProps) {
  const [query, setQuery] = useState(
    value ? `${value.name}, ${formatCountry(value.country_code)}` : ""
  );
  const [results, setResults] = useState<CityOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (value) {
      setQuery(`${value.name}, ${formatCountry(value.country_code)}`);
    }
  }, [value]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }

    // Avoid refetching if query matches selected city label
    if (value && trimmed === `${value.name}, ${formatCountry(value.country_code)}`) {
      return;
    }

    let cancelled = false;

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const staticRes = await searchStaticCities(trimmed);
        let cities = staticRes.cities;
        if (cities.length === 0) {
          const res = await fetch(`/api/cities?q=${encodeURIComponent(trimmed)}`);
          if (res.ok) {
            const data = (await res.json()) as { cities: CityOption[] };
            cities = data.cities ?? [];
          }
        }
        if (!cancelled) {
          setResults(cities);
          setOpen(true);
        }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 120);

    return () => {
      clearTimeout(timer);
      cancelled = true;
    };
  }, [query, value]);

  return (
    <div ref={wrapRef} className="relative w-full">
      <div className="relative flex items-center">
        <MapPin className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-muted)]" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (value) onChange(null);
          }}
          onFocus={() => {
            if (results.length > 0) setOpen(true);
          }}
          placeholder={placeholder}
          className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#141815] pl-10 pr-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:outline-none"
        />
        {loading && (
          <Loader2 className="absolute right-3.5 h-4 w-4 animate-spin text-[var(--text-muted)]" />
        )}
      </div>

      {open && !loading && results.length === 0 && query.trim().length >= 2 && !value && (
        <div className="absolute z-30 mt-1.5 w-full space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] p-3.5 text-xs shadow-2xl">
          <p className="font-medium text-[var(--text-primary)]">
            No matching city found for &ldquo;{query.trim()}&rdquo;
          </p>
          <p className="leading-relaxed text-[var(--text-secondary)]">
            Try typing just your city or country name (e.g. <span className="text-[var(--text-primary)]">Ambato</span> or{" "}
            <span className="text-[var(--text-primary)]">Ecuador</span>), or pick the nearest major city.
          </p>
          <a
            href={`mailto:shlokshah412@gmail.com?subject=${encodeURIComponent(
              `Missing city request: ${query.trim()}`
            )}&body=${encodeURIComponent(
              `Hi, please add this city/country to AudioTwin: ${query.trim()}`
            )}`}
            className="inline-flex items-center font-medium text-[#ddf279] hover:underline"
          >
            Still missing? Email developer to add it →
          </a>
        </div>
      )}

      {open && results.length > 0 && (
        <ul className="absolute z-30 mt-1.5 max-h-60 w-full overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] p-1.5 shadow-2xl">
          {results.map((city) => (
            <li key={city.geoname_id}>
              <button
                type="button"
                onClick={() => {
                  onChange(city);
                  setQuery(`${city.name}, ${formatCountry(city.country_code)}`);
                  setOpen(false);
                }}
                className="flex min-h-[42px] w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:bg-[#242b25]"
              >
                <span>
                  {city.name}
                  <span className="text-[var(--text-muted)]">
                    , {formatCountry(city.country_code)}
                  </span>
                </span>
                <span className="rounded bg-[#141815] px-2 py-0.5 text-xs font-medium text-[#ddf279]">
                  {city.country_code}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
