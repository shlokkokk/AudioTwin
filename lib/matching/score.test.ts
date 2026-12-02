import { describe, expect, it } from "vitest";
import { rankCandidates, scoreCandidate, type CandidateProfile, type SearchCriteria } from "./score";

const curepipeTwin: CandidateProfile = {
  id: "11111111-1111-1111-1111-111111111111",
  username: "curepipe_waves",
  age: 29,
  zodiac: "Libra",
  listenTime: "Evening",
  joinYear: 2022,
  joinMonth: 3,
  cityId: 934517,
  lat: -20.3167,
  lng: 57.5167,
  countryCode: "MU",
  topGenre: "Indie Pop",
  topArtists: ["Tame Impala", "The 1975", "Lorde"],
};

const baseSearch: SearchCriteria = {
  cityId: 934517,
  cityLat: -20.3167,
  cityLng: 57.5167,
  cityCountryCode: "MU",
  age: 29,
  zodiac: "Libra",
  listenTime: "Evening",
  joinYear: 2022,
  joinMonth: 3,
  looseMode: false,
};

describe("scoreCandidate", () => {
  it("returns Strong for an exact match across 4+ fields", () => {
    const result = scoreCandidate(baseSearch, curepipeTwin);
    expect(result).not.toBeNull();
    expect(result?.label).toBe("Strong");
    expect(result?.score).toBe(1);
    expect(result?.matchedFields).toEqual(
      expect.arrayContaining(["city", "age", "zodiac", "listen_time", "join_date"])
    );
  });

  it("removes exact-field mismatches in strict mode", () => {
    const wrongZodiac = scoreCandidate({ ...baseSearch, zodiac: "Scorpio" }, curepipeTwin);
    expect(wrongZodiac).toBeNull();

    const wrongListenTime = scoreCandidate(
      { ...baseSearch, listenTime: "Late night" },
      curepipeTwin
    );
    expect(wrongListenTime).toBeNull();

    const wrongJoinMonth = scoreCandidate({ ...baseSearch, joinMonth: 4 }, curepipeTwin);
    expect(wrongJoinMonth).toBeNull();
  });

  it("allows +/- 1 age tolerance with half points", () => {
    const result = scoreCandidate({ ...baseSearch, age: 30 }, curepipeTwin);
    expect(result).not.toBeNull();
    expect(result?.matchedFields).toContain("age");
    expect(result?.score).toBeLessThan(1);
    expect(result?.score).toBeGreaterThanOrEqual(0.85);
  });

  it("removes age difference >= 2 in strict mode", () => {
    const result = scoreCandidate({ ...baseSearch, age: 31 }, curepipeTwin);
    expect(result).toBeNull();
  });

  it("scores city distance bands properly (Port Louis ~18km from Curepipe)", () => {
    const portLouisSearch: SearchCriteria = {
      ...baseSearch,
      cityLat: -20.1609,
      cityLng: 57.5012,
      cityCountryCode: "MU",
    };
    const result = scoreCandidate(portLouisSearch, curepipeTwin);
    expect(result).not.toBeNull();
    expect(result?.distanceKm).toBeLessThanOrEqual(25);
    expect(result?.label).toBe("Strong");
  });

  it("keeps mismatches as score-only in loose mode", () => {
    const result = scoreCandidate(
      { ...baseSearch, zodiac: "Scorpio", looseMode: true },
      curepipeTwin
    );
    expect(result).not.toBeNull();
    expect(result?.matchedFields).not.toContain("zodiac");
  });

  it("never exposes unmatched fields or removes candidates due to optional fields", () => {
    const result = scoreCandidate(
      { ...baseSearch, topGenre: "Metal", topArtists: ["Metallica"] },
      curepipeTwin
    );
    expect(result).not.toBeNull();
    expect(result?.matchedFields).not.toContain("top_genre");
    expect(result?.matchedFields).not.toContain("top_artists");
  });
});

describe("rankCandidates", () => {
  it("excludes the searcher's own profile and caps at 20 results", () => {
    const many: CandidateProfile[] = Array.from({ length: 25 }, (_, i) => ({
      ...curepipeTwin,
      id: `00000000-0000-0000-0000-${String(i).padStart(12, "0")}`,
      username: `twin_${i}`,
    }));

    const ranked = rankCandidates(baseSearch, many, many[0].id);
    expect(ranked.length).toBe(20);
    expect(ranked.some((r) => r.id === many[0].id)).toBe(false);
  });
});
