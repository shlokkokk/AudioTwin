/**
 * Imports GeoNames cities1000 into the Supabase `cities` table.
 * Usage:
 *   1. Download https://download.geonames.org/export/dump/cities1000.zip
 *   2. Extract cities1000.txt into ./supabase/seed/cities1000.txt
 *   3. Run: npm run db:import-cities
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { createClient } from "@supabase/supabase-js";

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

interface CityRow {
  geoname_id: number;
  name: string;
  country_code: string;
  admin1: string | null;
  lat: number;
  lng: number;
  population: number;
}

async function main() {
  const filePath = path.resolve(process.cwd(), "supabase/seed/cities1000.txt");
  if (!fs.existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    console.error(
      "Download https://download.geonames.org/export/dump/cities1000.zip and extract cities1000.txt to supabase/seed/cities1000.txt"
    );
    process.exit(1);
  }

  const rl = readline.createInterface({
    input: fs.createReadStream(filePath, { encoding: "utf8" }),
    crlfDelay: Infinity,
  });

  let batch: CityRow[] = [];
  let total = 0;

  for await (const line of rl) {
    if (!line.trim()) continue;
    const cols = line.split("\t");
    if (cols.length < 15) continue;

    const geoname_id = Number(cols[0]);
    const name = cols[1]?.trim();
    const lat = Number(cols[4]);
    const lng = Number(cols[5]);
    const country_code = cols[8]?.trim().toUpperCase();
    const admin1 = cols[10]?.trim() || null;
    const population = Number(cols[14]) || 0;

    if (!geoname_id || !name || !country_code || Number.isNaN(lat) || Number.isNaN(lng)) {
      continue;
    }

    batch.push({ geoname_id, name, country_code, admin1, lat, lng, population });

    if (batch.length >= 1000) {
      const { error } = await supabase.from("cities").upsert(batch, { onConflict: "geoname_id" });
      if (error) throw error;
      total += batch.length;
      console.log(`Imported ${total} cities...`);
      batch = [];
    }
  }

  if (batch.length > 0) {
    const { error } = await supabase.from("cities").upsert(batch, { onConflict: "geoname_id" });
    if (error) throw error;
    total += batch.length;
  }

  console.log(`Done! Total cities imported: ${total}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
