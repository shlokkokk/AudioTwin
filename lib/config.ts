export const APP_CONFIG = {
  name: process.env.NEXT_PUBLIC_APP_NAME || "AudioTwin",
  tagline: "Find the stranger behind your Wrapped Audio Twin.",
  wrappedYear: 2026,
  minAge: 18,
  maxAge: 99,
  maxResults: 20,
  rateLimits: {
    searchesPerDay: 15,
    connectsPerDayNewAccount: 5,
    connectsPerDayEstablished: 10,
  },
} as const;

export const ZODIAC_SIGNS = [
  "Aries",
  "Taurus",
  "Gemini",
  "Cancer",
  "Leo",
  "Virgo",
  "Libra",
  "Scorpio",
  "Sagittarius",
  "Capricorn",
  "Aquarius",
  "Pisces",
] as const;

export type ZodiacSign = (typeof ZODIAC_SIGNS)[number];

export const LISTEN_TIMES = [
  "Early morning",
  "Morning",
  "Afternoon",
  "Evening",
  "Late night",
] as const;

export type ListenTime = (typeof LISTEN_TIMES)[number];

export const MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
] as const;

export const CONTACT_TYPES = [
  { value: "instagram", label: "Instagram", placeholder: "@handle" },
  { value: "discord", label: "Discord", placeholder: "username" },
  { value: "telegram", label: "Telegram", placeholder: "@username" },
  { value: "x", label: "X (Twitter)", placeholder: "@handle" },
  { value: "email", label: "Email", placeholder: "you@example.com" },
] as const;

export type ContactType = (typeof CONTACT_TYPES)[number]["value"];

export const SCORE_WEIGHTS = {
  joinDate: 4,
  city: 4,
  age: 2,
  topGenre: 2,
  topArtistsMax: 2,
  topArtistsPerMatch: 0.5,
  zodiac: 1,
  listenTime: 1,
} as const;

export const SCORE_THRESHOLDS = {
  strong: 0.85,
  strongMinFields: 4,
  possible: 0.6,
  cityFullKm: 25,
  cityHalfKm: 100,
} as const;
