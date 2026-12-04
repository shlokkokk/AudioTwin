# AudioTwin — Technical Architecture & Scaling History

This document covers the full system architecture, database schema, scaling optimizations, Web Push pipeline, and local development setup for **AudioTwin**.

---

## System Architecture

AudioTwin separates **frontend/edge caching**, **identity**, and **database compute** so each layer stays fast and resilient on free-tier infrastructure:

```text
Browser (Next.js 15 + Three.js + Tesseract.js OCR + sw.js Web Push)
  ├── Static City Shards (/cities/p/*.json, /cities/c/*.json) ──▶ Vercel Global CDN (0 DB queries)
  ├── Authentication (Anonymous + Google OAuth + linkIdentity) ─▶ Supabase Auth
  └── API Routes (/api/*) ──▶ pg.Pool (max: 1, 5s idle) ────────▶ Aiven PostgreSQL 18 (1 GB RAM)
```

### Core Components

- **Frontend & Edge:** Next.js 15 (App Router, React 19, Tailwind CSS v4) hosted on Vercel (`iad1`), featuring a custom Three.js/GLSL 3D thermal globe (`components/ThermalGlobe.tsx`), dark shimmer loading skeletons, and dynamic Edge PNG generation for `/icon`, `/apple-icon`, `/opengraph-image`, and `/api/og`.
- **Client-Side Screenshot OCR:** `tesseract.js` runs **100% locally in the browser** (`lib/ocr/parseTwinCard.ts`) with anonymized Wrapped slide example modals (`public/examples/`) and phone/browser back-button handling. Screenshots never leave the user's device.
- **Zero-DB Static City Autocomplete:** `scripts/buildCityShards.ts` compiles GeoNames `cities1000.txt` (`172,233` cities) into **550 prefix shards** and **246 country shards** (`public/cities/`, `11.76 MB` total) with NFD accent normalization, multi-word indexing (e.g. `"York"` → `"New York"`), `"Country"` / `"City, Country"` parsing, and automatic fallback to `/api/cities` (Postgres `pg_trgm`).
- **Authentication (Supabase Auth):** Supports 1-tap device login (`signInAnonymously`), Google OAuth, and cross-device account linking (`linkIdentity`) while keeping the same immutable `user_id` UUID across sessions.
- **Database (Dedicated Aiven PostgreSQL 18):** Stores `cities`, `profiles`, `contacts`, `connections`, `saved_searches`, `reports`, `search_log`, and `push_subscriptions`, plus `search_profiles(...)`, `haversine_km(...)`, and `get_public_stats()` PL/pgSQL functions. Server routes connect via `lib/db/pool.ts` (`pg.Pool` tuned to `max: 1` and `5s` idle timeout per serverless function).
- **Web Push Notifications:** `public/sw.js` + `lib/push/subscribeClient.ts` + `lib/push/sendPush.ts` (`web-push` with VAPID keys) deliver background lock-screen alerts on twin requests and acceptances for **both** anonymous and Google-linked users, automatically pruning `404`/`410` expired endpoints.

---

## Architecture Evolution (History → Current)

1. **Initial Launch (All-in-One Supabase Free `Nano`):**
   Auth, PostgREST, and PostgreSQL all shared Supabase's 512 MB Nano VM. Under viral traffic spikes, 30-second client polling, `search_profiles` calls inside `/api/notifications`, and uncached `/api/cities` trigram lookups depleted Supabase Disk IO Budget and pushed Nano into Swap/`IOwait`.
2. **Polling Removal & CDN Caching:**
   Removed 30-second `setInterval` loops in `Navbar` and `/search`, moved `radarMatchesCount` behind `/api/notifications?radar=1` (called only on `/connections`), and added `Cache-Control` headers on `/api/stats` (`s-maxage=60`) and `/api/cities` (`s-maxage=86400`).
3. **Static CDN City Shards:**
   Offloaded `172,233` GeoNames cities from Postgres to static sharded JSON files on Vercel CDN (`scripts/buildCityShards.ts`), eliminating ~73% of heavy `SELECT` traffic and freeing Postgres `pg_trgm` index buffers.
4. **Web Push & UX Hardening:**
   Added VAPID Web Push across `/api/connect` and `/api/connect/[id]/respond`, switched `/onboarding` & `/search` error reporting so the developer bug banner only triggers on `5xx`/Auth failures (with progressive inline hints on repeat form errors), and added direct action links for incomplete profiles/sessions.
5. **Database Offload to Dedicated Aiven PostgreSQL:**
   Migrated all tables, functions, and live data (`scripts/migrateToAiven.ts`) to a dedicated **Aiven PostgreSQL 18** (`1 GB` RAM) instance while keeping **Supabase Auth** (`user_id` identity) untouched.

---

## Privacy & Security Model

- **No Public Directory:** Profiles are never browsable; only `search_profiles` results with score `>= 0.6` and minimum criteria (`>= 3` fields including city or join date) are returned.
- **Matched Fields Only:** Search responses return `matched_fields` and optional `distance_km` without exposing unmatched attributes.
- **Mutual Handle Reveal:** Contact handles (`contacts` table) are only joined and returned in `GET /api/connect` when `connections.status = 'accepted'`.
- **Server-Side Ownership Checks:** Every mutating API route verifies `supabase.auth.getUser()` and scopes queries strictly by `user.id` / `profile.id` (e.g. only `target_id` can accept/decline a connection request).
- **Rate Limits:** `15` searches/day (`search_log`), `5` connection requests/day for accounts `< 24h` old (`10/day` after), and max `10` saved Twin Radar searches per profile.

---

## Project Structure

```text
app/
  api/
    account/              # DELETE account (cascades Aiven DB + deletes Supabase Auth user)
    cities/               # Postgres pg_trgm fallback for city/country autocomplete
    connect/              # GET connections (with accepted contacts), POST request + Web Push
    connect/[id]/respond/ # Accept / decline / block + Web Push notification
    notifications/        # Pending/accepted counts + optional ?radar=1 Twin Radar check
    og/                   # Shareable OG card endpoint
    profile/              # GET / POST / PATCH user profile & contact handle
    push/subscribe/       # POST / DELETE browser Web Push subscriptions
    report/               # Submit abuse reports
    saved-search/         # Save Twin Radar criteria
    search/               # Rate-limited twin search via search_profiles(...)
    stats/                # Public aggregate counts (CDN cached)
  auth/callback/          # OAuth callback routing to /search or /onboarding via Aiven DB
  connections/            # Incoming/outgoing/accepted connections + Twin Radar banner
  login/                  # 1-tap anonymous login & Google OAuth
  onboarding/             # Create/edit own Audio Twin card
  search/                 # Upload screenshots or enter clues to find twins
  settings/               # Card overview, visibility toggle, Google sync, account deletion
  icon.tsx                # Edge-rendered favicon (TwinOrb logo)
  apple-icon.tsx          # Edge-rendered Apple Touch icon
  opengraph-image.tsx     # Edge-rendered 1200x630 social preview card
components/               # CityAutocomplete, TwinCardForm, Navbar, ThermalGlobe, TwinOrb, ResultCard
lib/
  db/pool.ts              # Pooled PostgreSQL client (pg.Pool) for Aiven
  matching/score.ts       # Scoring helpers & Vitest suite
  ocr/parseTwinCard.ts    # Client-side Tesseract OCR parser & Vitest suite
  push/                   # Server web-push sender & client Service Worker registration
  supabase/               # SSR, browser, and admin Supabase Auth clients
scripts/
  buildCityShards.ts      # Generates public/cities/ prefix & country JSON shards
  migrateToAiven.ts       # Idempotent schema + cities + live Supabase -> Aiven data migration
  importCities.ts         # Standalone GeoNames cities1000 importer
supabase/migrations/      # SQL schema migrations (0001 through 0004)
```

---

## Local Development

### Prerequisites
- Node.js 20+
- A Supabase project (Auth enabled: Anonymous + Google OAuth + Manual Identity Linking)
- A PostgreSQL 16+ database (`DATABASE_URL`, e.g. Aiven Free)

### Environment Variables (`.env.local`)

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
DATABASE_URL=
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
```

### Commands

```bash
npm install
npx tsx scripts/migrateToAiven.ts   # Apply schema, load cities1000, and sync data
npx tsx scripts/buildCityShards.ts  # Rebuild public/cities/ static CDN shards
npm test                            # Run Vitest unit tests (OCR + matching)
npm run build                       # Production Next.js build
npm run dev                         # Start local dev server (Turbopack)
```
