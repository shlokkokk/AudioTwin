import { z } from "zod";
import { APP_CONFIG, ZODIAC_SIGNS } from "./config";

const urlLikePattern = /(https?:\/\/|www\.|\.[a-z]{2,}\/)/i;
const unsafeTextPattern = /(<|>|javascript:|data:text\/html)/i;

const safeText = (max: number, label = "Field") =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or less`)
    .refine((v) => !unsafeTextPattern.test(v), `${label} contains disallowed characters`);

export const profileSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username must be 20 characters or less")
    .regex(
      /^[a-zA-Z0-9 _.-]+$/,
      "Username can only contain letters, numbers, spaces, underscores, dots, and hyphens"
    ),
  age: z.coerce
    .number()
    .int()
    .min(APP_CONFIG.minAge, "You must be at least 18 years old")
    .max(APP_CONFIG.maxAge, "Enter a valid age"),
  zodiac: z.enum(ZODIAC_SIGNS, { message: "Select a star sign" }),
  listenTime: z
    .string()
    .trim()
    .max(40, "Listening time is too long")
    .optional()
    .nullable(),
  joinYear: z.coerce
    .number()
    .int()
    .min(2006, "Spotify launched in 2006")
    .max(APP_CONFIG.wrappedYear, `Join year cannot be after ${APP_CONFIG.wrappedYear}`)
    .optional()
    .nullable(),
  joinMonth: z.coerce.number().int().min(1).max(12).optional().nullable(),
  cityId: z.coerce.number().int().positive("Select a city from the list"),
  topGenre: safeText(50, "Top genre").optional().nullable(),
  topArtists: z
    .array(safeText(60, "Artist name").refine((v) => v.length >= 1))
    .max(5, "Up to 5 top artists")
    .optional()
    .default([]),
  searchable: z.boolean().optional().default(true),
  ageConfirmed: z.literal(true, {
    message: "You must confirm you are 18 or older",
  }),
  contactType: z.enum(["instagram", "discord", "telegram", "x", "email"]).optional().nullable(),
  contactValue: safeText(80, "Contact handle").optional().nullable(),
});

export const searchSchema = z
  .object({
    cityId: z.coerce.number().int().positive().optional().nullable(),
    cityLat: z.coerce.number().min(-90).max(90).optional().nullable(),
    cityLng: z.coerce.number().min(-180).max(180).optional().nullable(),
    cityCountryCode: z.string().trim().length(2).optional().nullable(),
    age: z.coerce.number().int().min(18).max(99).optional().nullable(),
    zodiac: z.enum(ZODIAC_SIGNS).optional().nullable(),
    listenTime: z.string().trim().min(2).max(40).optional().nullable(),
    joinYear: z.coerce.number().int().min(2006).max(APP_CONFIG.wrappedYear).optional().nullable(),
    joinMonth: z.coerce.number().int().min(1).max(12).optional().nullable(),
    topGenre: z.string().trim().max(50).optional().nullable(),
    topArtists: z.array(z.string().trim().min(1).max(60)).max(5).optional().default([]),
    looseMode: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    const hasPartialJoin = Boolean(data.joinYear) !== Boolean(data.joinMonth);
    if (hasPartialJoin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Select both join month and join year.",
      });
    }

    const hasJoinDate = Boolean(data.joinYear && data.joinMonth);
    const hasCity = Boolean(data.cityId && data.cityLat != null && data.cityLng != null);

    let providedCount = 0;
    if (hasCity) providedCount++;
    if (data.age != null) providedCount++;
    if (data.zodiac) providedCount++;
    if (data.listenTime) providedCount++;
    if (hasJoinDate) providedCount++;

    if (providedCount < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter at least 3 fields from your twin's card so results stay meaningful.",
      });
    }

    if (!hasCity && !hasJoinDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Include either their city or the month & year they joined Spotify.",
      });
    }
  });

export const connectRequestSchema = z.object({
  targetId: z.string().uuid("Invalid profile ID"),
  message: z
    .string()
    .trim()
    .max(200, "Message must be 200 characters or less")
    .refine((val) => !urlLikePattern.test(val), "Links are not allowed in connection requests")
    .optional()
    .default(""),
  sharedArtistsCount: z.coerce.number().int().min(0).max(100).optional().nullable(),
  giftedSong: z.string().trim().max(100).optional().nullable(),
});

export const connectRespondSchema = z.object({
  action: z.enum(["accepted", "declined", "blocked"]),
});

export const reportSchema = z.object({
  reportedId: z.string().uuid("Invalid profile ID"),
  reason: z.enum(["fake_profile", "harassment", "underage", "spam", "other"]),
  details: z.string().trim().max(500).optional().default(""),
});
