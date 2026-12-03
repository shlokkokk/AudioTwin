import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

interface CityRow {
  geoname_id: number;
  name: string;
  country_code: string;
  admin1: string | null;
  lat: number;
  lng: number;
}

const FALLBACK_CITIES: CityRow[] = [
  { geoname_id: 934154, name: "Port Louis", country_code: "MU", admin1: "Port Louis", lat: -20.1609, lng: 57.5012 },
  { geoname_id: 934517, name: "Curepipe", country_code: "MU", admin1: "Plaines Wilhems", lat: -20.3167, lng: 57.5167 },
  { geoname_id: 1275339, name: "Mumbai", country_code: "IN", admin1: "Maharashtra", lat: 19.076, lng: 72.8777 },
  { geoname_id: 1273294, name: "Delhi", country_code: "IN", admin1: "Delhi", lat: 28.6139, lng: 77.209 },
  { geoname_id: 1277333, name: "Bengaluru", country_code: "IN", admin1: "Karnataka", lat: 12.9716, lng: 77.5946 },
  { geoname_id: 2643743, name: "London", country_code: "GB", admin1: "England", lat: 51.5074, lng: -0.1278 },
  { geoname_id: 5128581, name: "New York", country_code: "US", admin1: "New York", lat: 40.7128, lng: -74.006 },
  { geoname_id: 1850147, name: "Tokyo", country_code: "JP", admin1: "Tokyo", lat: 35.6762, lng: 139.6503 },
];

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
  try {
    const dn = new Intl.DisplayNames(["en"], { type: "region" });
    for (let a = 65; a <= 90; a++) {
      for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b);
        const name = dn.of(code);
        if (name && name !== code && !name.toLowerCase().includes("unknown")) {
          map.set(name.toLowerCase(), code);
        }
      }
    }
  } catch {
    // Fallback if Intl.DisplayNames is unavailable
  }
  return map;
})();

function findCountryCode(query: string): { exact: string | null; prefix: string | null } {
  const lower = query.toLowerCase().trim();
  const exact = COUNTRY_NAME_TO_CODE.get(lower) ?? null;
  if (exact) return { exact, prefix: exact };
  if (lower.length >= 4) {
    for (const [name, code] of COUNTRY_NAME_TO_CODE) {
      if (name.startsWith(lower)) return { exact: null, prefix: code };
    }
  }
  return { exact: null, prefix: null };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = (searchParams.get("q") ?? "").trim();
  const cleaned = raw.replace(/[%_\\]/g, "").slice(0, 60);

  if (cleaned.length < 2) {
    return NextResponse.json({ cities: [] });
  }

  const parts = cleaned.split(",").map((p) => p.trim()).filter(Boolean);
  const cityPart = (parts[0] ?? cleaned).replace(/,/g, "");
  const countryPart = parts[1] ? findCountryCode(parts[1]).prefix : null;

  try {
    const supabase = await createServerSupabase();
    const results: CityRow[] = [];
    const seen = new Set<number>();

    const addRows = (rows: CityRow[] | null) => {
      for (const r of rows ?? []) {
        if (!seen.has(r.geoname_id)) {
          seen.add(r.geoname_id);
          results.push(r);
        }
      }
    };

    const { exact: exactCountry, prefix: prefixCountry } = findCountryCode(cleaned);

    // 1. Direct city prefix match (filtered by country if user typed "City, Country")
    let cityQuery = supabase
      .from("cities")
      .select("geoname_id, name, country_code, admin1, lat, lng")
      .ilike("name", `${cityPart}%`)
      .order("population", { ascending: false })
      .limit(10);

    if (countryPart) {
      cityQuery = cityQuery.eq("country_code", countryPart);
    }

    const { data: cityRows, error } = await cityQuery;
    if (!error) addRows(cityRows);

    // 2. If user typed a country name (e.g. "Ecuador"), include top cities in that country
    const countryToFetch = !countryPart ? exactCountry ?? (results.length === 0 ? prefixCountry : null) : null;
    if (countryToFetch && results.length < 10) {
      const { data: countryCities } = await supabase
        .from("cities")
        .select("geoname_id, name, country_code, admin1, lat, lng")
        .eq("country_code", countryToFetch)
        .order("population", { ascending: false })
        .limit(10 - results.length);
      addRows(countryCities);
    }

    // 3. Fallback to trigram substring match if still empty
    if (results.length === 0 && cityPart.length >= 3) {
      let subQuery = supabase
        .from("cities")
        .select("geoname_id, name, country_code, admin1, lat, lng")
        .ilike("name", `%${cityPart}%`)
        .order("population", { ascending: false })
        .limit(10);
      if (countryPart) {
        subQuery = subQuery.eq("country_code", countryPart);
      }
      const { data: subRows } = await subQuery;
      addRows(subRows);
    }

    if (results.length > 0) {
      return NextResponse.json(
        { cities: results.slice(0, 10) },
        {
          headers: {
            "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
          },
        }
      );
    }
  } catch {
    // Fall back to starter list when Supabase env is not yet configured
  }

  const lower = cityPart.toLowerCase();
  const filtered = FALLBACK_CITIES.filter((c) => c.name.toLowerCase().includes(lower));
  return NextResponse.json({ cities: filtered });
}
