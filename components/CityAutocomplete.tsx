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

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/cities?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = (await res.json()) as { cities: CityOption[] };
          setResults(data.cities ?? []);
          setOpen(true);
        }
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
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
