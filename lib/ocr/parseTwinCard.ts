import { LISTEN_TIMES, MONTHS, ZODIAC_SIGNS } from "@/lib/config";

export interface ParsedTwinCard {
  cityQuery?: string;
  age?: string;
  zodiac?: string;
  listenTime?: string;
  joinMonth?: string;
  joinYear?: string;
  topGenre?: string;
  topArtists?: string[];
}

export function parseTwinCardText(rawText: string): ParsedTwinCard {
  const text = rawText.replace(/\r/g, "\n");
  const result: ParsedTwinCard = {};

  // 1. Zodiac (match any of the 12 signs case-insensitively)
  for (const sign of ZODIAC_SIGNS) {
    const regex = new RegExp(`\\b${sign}\\b`, "i");
    if (regex.test(text)) {
      result.zodiac = sign;
      break;
    }
  }

  // 2. Listening time (presets first, then fallback after "Usually listens")
  for (const time of LISTEN_TIMES) {
    const regex = new RegExp(time.replace(/\s+/g, "\\s+"), "i");
    if (regex.test(text)) {
      result.listenTime = time;
      break;
    }
  }

  // 3. Age (handles both "Age 33" and 2-column "Age  Star sign \n 33  Scorpio")
  const ageMatch =
    text.match(/Age[\s:\n]+(\d{2})\b/i) ?? text.match(/Age[^\n]*\n\s*(\d{2})\b/i);
  if (ageMatch) {
    const n = Number(ageMatch[1]);
    if (n >= 18 && n <= 99) {
      result.age = String(n);
    }
  }

  // 4. Joined Spotify (Month Name + 4-digit Year)
  const monthNames = MONTHS.map((m) => m.label).join("|");
  const joinRegex = new RegExp(`(${monthNames})\\s+(20[0-2]\\d)`, "i");
  const joinMatch = text.match(joinRegex);
  if (joinMatch) {
    const foundMonth = MONTHS.find(
      (m) => m.label.toLowerCase() === joinMatch[1].toLowerCase()
    );
    if (foundMonth) {
      result.joinMonth = String(foundMonth.value);
      result.joinYear = joinMatch[2];
    }
  }

  // 5. City ("close to <City>, <Country>" or "close to <City>")
  const cityMatch = text.match(/close\s+to\s+([A-Za-z\u00C0-\u024F\s'-]+?)(?:,|\n|$)/i);
  if (cityMatch) {
    const cleaned = cityMatch[1].trim();
    if (cleaned.length >= 2 && cleaned.length <= 50) {
      result.cityQuery = cleaned;
    }
  }

  // 6. Optional Top Genre ("share <Genre> as a top genre")
  const genreMatch = text.match(/share\s+([A-Za-z0-9\s&-]+?)\s+as\s+a\s+top\s+genre/i);
  if (genreMatch) {
    result.topGenre = genreMatch[1].trim();
  }

  // 7. Optional Top Artists ("hop from <Artist1> to <Artist2> without missing")
  const hopMatch = text.match(
    /hop\s+from\s+([A-Za-z0-9\s.&'’-]+?)\s+to\s+([A-Za-z0-9\s.&'’-]+?)\s+without\s+missing/i
  );
  if (hopMatch) {
    const a1 = hopMatch[1].trim();
    const a2 = hopMatch[2].trim();
    const artists = [a1, a2].filter((a) => a.length >= 2 && a.length <= 60);
    if (artists.length > 0) {
      result.topArtists = artists;
    }
  }

  return result;
}
