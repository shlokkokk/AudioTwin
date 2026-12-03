/**
 * Builds static sharded JSON files in public/cities/ from GeoNames cities1000.txt
 * so city & country autocomplete runs on Vercel CDN with 0 database queries.
 *
 * Usage: npx tsx scripts/buildCityShards.ts
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

interface ParsedCity {
  id: number;
  name: string;
  ascii: string;
  cc: string;
  admin1: string | null;
  lat: number;
  lng: number;
  pop: number;
}

type CompactCity =
  | [number, string, string, string | null, number, number]
  | [number, string, string, string | null, number, number, string];

function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function getPrefixKey(s: string): string {
  const clean = normalizeText(s).replace(/[^a-z0-9]/g, "");
  return clean.slice(0, 2) || "_";
}

function toCompact(c: ParsedCity): CompactCity {
  const normName = normalizeText(c.name);
  const normAscii = normalizeText(c.ascii);
  if (normAscii && normAscii !== normName) {
    return [c.id, c.name, c.cc, c.admin1, c.lat, c.lng, c.ascii];
  }
  return [c.id, c.name, c.cc, c.admin1, c.lat, c.lng];
}

async function main() {
  const filePath = path.resolve(process.cwd(), "supabase/seed/cities1000.txt");
  if (!fs.existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    process.exit(1);
  }

  const prefixBuckets = new Map<string, ParsedCity[]>();
  const countryBuckets = new Map<string, ParsedCity[]>();
  let total = 0;

  const rl = readline.createInterface({
    input: fs.createReadStream(filePath, { encoding: "utf8" }),
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    if (!line.trim()) continue;
    const cols = line.split("\t");
    if (cols.length < 15) continue;

    const id = Number(cols[0]);
    const name = cols[1]?.trim();
    const ascii = cols[2]?.trim() || name;
    const lat = Number(Number(cols[4]).toFixed(4));
    const lng = Number(Number(cols[5]).toFixed(4));
    const cc = cols[8]?.trim().toUpperCase();
    const admin1 = cols[10]?.trim() || null;
    const pop = Number(cols[14]) || 0;

    if (!id || !name || !cc || Number.isNaN(lat) || Number.isNaN(lng)) continue;

    const city: ParsedCity = { id, name, ascii, cc, admin1, lat, lng, pop };
    total++;

    const keys = new Set<string>();
    keys.add(getPrefixKey(name));
    keys.add(getPrefixKey(ascii));

    // Also index subsequent words (len >= 3) of multi-word cities so e.g. "York" finds "New York"
    for (const source of [name, ascii]) {
      const words = normalizeText(source).split(/[\s-]+/);
      for (let i = 1; i < words.length; i++) {
        const w = words[i].replace(/[^a-z0-9]/g, "");
        if (w.length >= 3) {
          keys.add(w.slice(0, 2));
        }
      }
    }

    for (const key of keys) {
      const bucket = prefixBuckets.get(key) ?? [];
      bucket.push(city);
      prefixBuckets.set(key, bucket);
    }

    const cBucket = countryBuckets.get(cc) ?? [];
    cBucket.push(city);
    countryBuckets.set(cc, cBucket);
  }

  const outRoot = path.resolve(process.cwd(), "public/cities");
  const prefixDir = path.join(outRoot, "p");
  const countryDir = path.join(outRoot, "c");

  fs.rmSync(outRoot, { recursive: true, force: true });
  fs.mkdirSync(prefixDir, { recursive: true });
  fs.mkdirSync(countryDir, { recursive: true });

  let totalBytes = 0;

  for (const [key, list] of prefixBuckets) {
    list.sort((a, b) => b.pop - a.pop);
    const payload = JSON.stringify(list.map(toCompact));
    totalBytes += Buffer.byteLength(payload);
    fs.writeFileSync(path.join(prefixDir, `${key}.json`), payload);
  }

  for (const [cc, list] of countryBuckets) {
    list.sort((a, b) => b.pop - a.pop);
    const payload = JSON.stringify(list.slice(0, 15).map(toCompact));
    totalBytes += Buffer.byteLength(payload);
    fs.writeFileSync(path.join(countryDir, `${cc}.json`), payload);
  }

  console.log(
    `Built ${prefixBuckets.size} prefix shards + ${countryBuckets.size} country shards (${total} cities, ${(
      totalBytes /
      (1024 * 1024)
    ).toFixed(2)} MB total)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
