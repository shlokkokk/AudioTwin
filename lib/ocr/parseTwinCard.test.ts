import { describe, expect, it } from "vitest";
import { parseTwinCardText } from "./parseTwinCard";

describe("parseTwinCardText", () => {
  it("extracts city, age, zodiac, listen time, and join date from Wrapped OCR text", () => {
    const sample = `
      Your audio twin is close to
      Port Louis,
      Mauritius
      Age          Star sign
      33           Scorpio
      Usually listens   Joined Spotify
      Late night        December
                        2021
    `;
    const parsed = parseTwinCardText(sample);
    expect(parsed.cityQuery).toBe("Port Louis");
    expect(parsed.age).toBe("33");
    expect(parsed.zodiac).toBe("Scorpio");
    expect(parsed.listenTime).toBe("Late night");
    expect(parsed.joinMonth).toBe("12");
    expect(parsed.joinYear).toBe("2021");
  });

  it("extracts shared top genre and hop artists from How you're connected slide", () => {
    const sample =
      "You two hop from One Direction to Abhijeet without missing a beat. 14 of your top artists are the same. And you share Hindi Pop as a top genre.";
    const parsed = parseTwinCardText(sample);
    expect(parsed.topGenre).toBe("Hindi Pop");
    expect(parsed.topArtists).toEqual(["One Direction", "Abhijeet"]);
  });
});
