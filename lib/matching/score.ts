import { APP_CONFIG, SCORE_THRESHOLDS, SCORE_WEIGHTS } from "../config";

export interface SearchCriteria {
  cityId?: number | null;
  cityLat?: number | null;
  cityLng?: number | null;
  cityCountryCode?: string | null;
  age?: number | null;
  zodiac?: string | null;
  listenTime?: string | null;
  joinYear?: number | null;
  joinMonth?: number | null;
  topGenre?: string | null;
  topArtists?: string[];
  looseMode?: boolean;
}

export interface CandidateProfile {
  id: string;
  username: string;
  age: number;
  zodiac: string;
  listenTime: string;
  joinYear: number;
  joinMonth: number;
  cityId: number;
  lat: number;
  lng: number;
  countryCode: string;
  topGenre?: string | null;
  topArtists?: string[];
}

export type MatchLabel = "Strong" | "Possible";

export type MatchedField =
  | "city"
  | "age"
  | "zodiac"
  | "listen_time"
  | "join_date"
  | "top_genre"
  | "top_artists";

export interface ScoredMatch {
  id: string;
  username: string;
  score: number;
  label: MatchLabel;
  matchedFields: MatchedField[];
  distanceKm?: number;
  connectionStatus?: "pending" | "accepted" | "declined" | "blocked" | null;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function normalizeText(value?: string | null): string {
  return (value ?? "").trim().toLowerCase();
}

export function scoreCandidate(
  criteria: SearchCriteria,
  candidate: CandidateProfile
): ScoredMatch | null {
  const strict = !criteria.looseMode;
  let earned = 0;
  let possible = 0;
  const matchedFields: MatchedField[] = [];
  let distanceKm: number | undefined;

  // 1. Join month and year
  if (criteria.joinYear != null && criteria.joinMonth != null) {
    possible += SCORE_WEIGHTS.joinDate;
    const yearMatch = criteria.joinYear === candidate.joinYear;
    const monthMatch = criteria.joinMonth === candidate.joinMonth;

    if (yearMatch && monthMatch) {
      earned += SCORE_WEIGHTS.joinDate;
      matchedFields.push("join_date");
    } else if (strict) {
      return null;
    } else if (yearMatch) {
      // Loose mode gives partial credit for same year
      earned += SCORE_WEIGHTS.joinDate * 0.4;
    }
  }

  // 2. City (fuzzy distance bands)
  if (
    criteria.cityLat != null &&
    criteria.cityLng != null &&
    criteria.cityCountryCode
  ) {
    possible += SCORE_WEIGHTS.city;
    distanceKm = Math.round(
      haversineKm(criteria.cityLat, criteria.cityLng, candidate.lat, candidate.lng)
    );
    const sameCountry =
      normalizeText(criteria.cityCountryCode) === normalizeText(candidate.countryCode);

    if (distanceKm <= SCORE_THRESHOLDS.cityFullKm) {
      earned += SCORE_WEIGHTS.city;
      matchedFields.push("city");
    } else if (distanceKm <= SCORE_THRESHOLDS.cityHalfKm) {
      earned += SCORE_WEIGHTS.city * 0.5;
      matchedFields.push("city");
    } else if (sameCountry) {
      earned += SCORE_WEIGHTS.city * 0.25;
      matchedFields.push("city");
    } else if (strict) {
      return null;
    }
  }

  // 3. Age (exact full, +/- 1 half)
  if (criteria.age != null) {
    possible += SCORE_WEIGHTS.age;
    const diff = Math.abs(criteria.age - candidate.age);
    if (diff === 0) {
      earned += SCORE_WEIGHTS.age;
      matchedFields.push("age");
    } else if (diff === 1) {
      earned += SCORE_WEIGHTS.age * 0.5;
      matchedFields.push("age");
    } else if (strict) {
      return null;
    }
  }

  // 4. Zodiac (exact filter in strict mode)
  if (criteria.zodiac) {
    possible += SCORE_WEIGHTS.zodiac;
    if (normalizeText(criteria.zodiac) === normalizeText(candidate.zodiac)) {
      earned += SCORE_WEIGHTS.zodiac;
      matchedFields.push("zodiac");
    } else if (strict) {
      return null;
    }
  }

  // 5. Listening time (exact filter in strict mode)
  if (criteria.listenTime) {
    possible += SCORE_WEIGHTS.listenTime;
    if (normalizeText(criteria.listenTime) === normalizeText(candidate.listenTime)) {
      earned += SCORE_WEIGHTS.listenTime;
      matchedFields.push("listen_time");
    } else if (strict) {
      return null;
    }
  }

  // 6. Optional: Top genre (bonus only, never removes)
  if (criteria.topGenre && normalizeText(criteria.topGenre).length > 0) {
    if (
      candidate.topGenre &&
      normalizeText(criteria.topGenre) === normalizeText(candidate.topGenre)
    ) {
      possible += SCORE_WEIGHTS.topGenre;
      earned += SCORE_WEIGHTS.topGenre;
      matchedFields.push("top_genre");
    }
  }

  // 7. Optional: Top artists overlap (bonus only, never removes)
  if (criteria.topArtists && criteria.topArtists.length > 0 && candidate.topArtists?.length) {
    const querySet = new Set(criteria.topArtists.map(normalizeText).filter(Boolean));
    const candSet = new Set(candidate.topArtists.map(normalizeText).filter(Boolean));
    let shared = 0;
    for (const artist of querySet) {
      if (candSet.has(artist)) shared++;
    }
    if (shared > 0) {
      const artistPoints = Math.min(
        SCORE_WEIGHTS.topArtistsMax,
        shared * SCORE_WEIGHTS.topArtistsPerMatch
      );
      possible += artistPoints;
      earned += artistPoints;
      matchedFields.push("top_artists");
    }
  }

  if (possible === 0) return null;

  const normalized = Number((earned / possible).toFixed(4));
  if (normalized < SCORE_THRESHOLDS.possible) return null;

  const label: MatchLabel =
    normalized >= SCORE_THRESHOLDS.strong &&
    matchedFields.length >= SCORE_THRESHOLDS.strongMinFields
      ? "Strong"
      : "Possible";

  return {
    id: candidate.id,
    username: candidate.username,
    score: normalized,
    label,
    matchedFields,
    distanceKm,
  };
}

export function rankCandidates(
  criteria: SearchCriteria,
  candidates: CandidateProfile[],
  excludeProfileId?: string
): ScoredMatch[] {
  const results: ScoredMatch[] = [];

  for (const candidate of candidates) {
    if (excludeProfileId && candidate.id === excludeProfileId) continue;
    const scored = scoreCandidate(criteria, candidate);
    if (scored) results.push(scored);
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.matchedFields.length - a.matchedFields.length;
  });

  return results.slice(0, APP_CONFIG.maxResults);
}
