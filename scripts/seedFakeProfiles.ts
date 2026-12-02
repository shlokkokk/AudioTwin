/**
 * Seeds synthetic test profiles (including the Curepipe fixture) for local load/matching tests.
 * Never uses real people's data.
 */
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { LISTEN_TIMES, ZODIAC_SIGNS } from "../lib/config";

if (fs.existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const SAMPLE_GENRES = [
  "Hindi Pop",
  "Indie Pop",
  "Bedroom Pop",
  "Synthwave",
  "Afrobeats",
  "Alt R&B",
  "Shoegaze",
  "Desi Hip Hop",
];

async function main() {
  const { data: cities, error: cityErr } = await supabase
    .from("cities")
    .select("geoname_id, name, country_code, lat, lng")
    .order("population", { ascending: false })
    .limit(50);

  if (cityErr || !cities || cities.length === 0) {
    console.error("Seed cities first before running seedFakeProfiles.");
    process.exit(1);
  }

  // Ensure Curepipe test city exists
  const curepipe = {
    geoname_id: 934517,
    name: "Curepipe",
    country_code: "MU",
    admin1: "Plaines Wilhems",
    lat: -20.3167,
    lng: 57.5167,
    population: 78618,
  };
  await supabase.from("cities").upsert(curepipe, { onConflict: "geoname_id" });

  console.log("Creating synthetic auth users + profiles (100 fixtures)...");
  for (let i = 0; i < 100; i++) {
    const email = `synthetic_twin_${i}@example.test`;
    const { data: created, error: authErr } = await supabase.auth.admin.createUser({
      email,
      email_confirm: true,
    });
    if (authErr || !created.user) continue;

    const isFixture = i === 0;
    const city = isFixture ? curepipe : cities[i % cities.length];

    await supabase.from("profiles").insert({
      user_id: created.user.id,
      username: isFixture ? "curepipe_fixture" : `synth_twin_${i}`,
      wrapped_year: 2026,
      age: isFixture ? 29 : 18 + (i % 22),
      zodiac: isFixture ? "Libra" : ZODIAC_SIGNS[i % ZODIAC_SIGNS.length],
      listen_time: isFixture ? "Evening" : LISTEN_TIMES[i % LISTEN_TIMES.length],
      join_year: isFixture ? 2022 : 2016 + (i % 10),
      join_month: isFixture ? 3 : 1 + (i % 12),
      city_id: city.geoname_id,
      lat: city.lat,
      lng: city.lng,
      country_code: city.country_code,
      top_genre: isFixture ? "Indie Pop" : SAMPLE_GENRES[i % SAMPLE_GENRES.length],
      top_artists: isFixture ? ["Tame Impala", "Lorde"] : [],
      searchable: true,
      age_confirmed_at: new Date().toISOString(),
    });
  }

  console.log("Synthetic profile seeding complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
