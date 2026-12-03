import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

const FALLBACK_CITIES = [
  { geoname_id: 934154, name: "Port Louis", country_code: "MU", admin1: "Port Louis", lat: -20.1609, lng: 57.5012 },
  { geoname_id: 934517, name: "Curepipe", country_code: "MU", admin1: "Plaines Wilhems", lat: -20.3167, lng: 57.5167 },
  { geoname_id: 1275339, name: "Mumbai", country_code: "IN", admin1: "Maharashtra", lat: 19.076, lng: 72.8777 },
  { geoname_id: 1273294, name: "Delhi", country_code: "IN", admin1: "Delhi", lat: 28.6139, lng: 77.209 },
  { geoname_id: 1277333, name: "Bengaluru", country_code: "IN", admin1: "Karnataka", lat: 12.9716, lng: 77.5946 },
  { geoname_id: 2643743, name: "London", country_code: "GB", admin1: "England", lat: 51.5074, lng: -0.1278 },
  { geoname_id: 5128581, name: "New York", country_code: "US", admin1: "New York", lat: 40.7128, lng: -74.006 },
  { geoname_id: 1850147, name: "Tokyo", country_code: "JP", admin1: "Tokyo", lat: 35.6762, lng: 139.6503 },
];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = (searchParams.get("q") ?? "").trim();
  const q = raw.replace(/[%_,\\]/g, "").slice(0, 60);

  if (q.length < 2) {
    return NextResponse.json({ cities: [] });
  }

  try {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase
      .from("cities")
      .select("geoname_id, name, country_code, admin1, lat, lng")
      .ilike("name", `${q}%`)
      .order("population", { ascending: false })
      .limit(10);

    if (!error && data && data.length > 0) {
      return NextResponse.json(
        { cities: data },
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

  const lower = q.toLowerCase();
  const filtered = FALLBACK_CITIES.filter((c) => c.name.toLowerCase().includes(lower));
  return NextResponse.json({ cities: filtered });
}
