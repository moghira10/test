# Mosque Connect (v1)

A mobile-friendly web app for finding nearby mosques and viewing prayer times set
directly by each mosque's admin. Implements the flows in `Mosque Connect — Product
& Technical Spec (v1)` (full text in `docs/SPEC.md`), Section 5.

## Two backends in this repo

There are actually two working implementations of the backend here, because
the project evolved mid-build:

- **`frontend/` + Supabase** (current, deployable to Vercel) — the React app
  talks directly to a Supabase project (Postgres + Auth) via
  `@supabase/supabase-js`. No server to host — this is what you'd deploy.
- **`backend/`** (earlier pass, kept as a reference) — a self-contained
  Express API with a local JSON-file datastore. Fully working for local dev,
  but not deployable to Vercel as-is (no persistent filesystem, not a
  serverless function). See its own section below if you want to run it.

The data model (`Mosque`/`PrayerSchedule`/`AdminUser` from spec Section 6) is
the same in both; only where the data lives differs.

## Deploying (Supabase + Vercel)

### 1. Supabase

Follow `docs/supabase/README.md`: run `docs/supabase/schema.sql` in your
project's SQL Editor (creates tables, RLS policies, and seeds 3 sample
Hyderabad mosques), then bootstrap the first super admin (one manual step —
auth users can't be created from SQL against a hosted project).

### 2. Vercel

This repo's code was pushed by an assistant session that could not reach
`api.vercel.com` (network policy) or run `vercel deploy` itself — connect it
yourself, it's quick:

1. [vercel.com/new](https://vercel.com/new) → **Import Git Repository** →
   select this repo.
2. **Root Directory**: set to `mosque-connect/frontend` (the import wizard
   should auto-detect it as a Vite project once you do).
3. **Environment Variables** — add:
   - `VITE_SUPABASE_URL` — your Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` — your Supabase anon/publishable key
4. Deploy. Vercel rebuilds automatically on every push to this branch.

`frontend/vercel.json` already has the SPA rewrite rule so client-side
routes (`/mosques/:id`, `/admin`, etc.) work on refresh.

I can't verify the live deploy myself (same network restriction) — please
click through it after deploying and let me know if anything's broken.

## Running the Supabase-backed frontend locally

```bash
cd mosque-connect/frontend
npm install
cp .env.example .env   # fill in VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
npm run dev             # http://localhost:5173
```

## What's implemented (Section 5 flows)

- **Visitor**: geolocation-based mosque search sorted by Haversine distance
  (computed client-side), with a text search fallback (area/locality/pincode)
  for denied-location or browsing-a-different-area cases. Mosque detail page
  shows all 5 daily prayers + Jumu'ah, description, optional photo/contact,
  and a "last updated by mosque" timestamp.
- **Mosque admin**: Supabase Auth email+password login; edit mosque profile;
  set recurring prayer times; add one-off dated overrides (e.g. Ramadan
  timings, special Jumu'ah) via `prayer_schedules.effective_from`/`effective_to`.
  All scoped by Postgres row-level security, not just app-layer checks.
- **Super admin**: add a mosque (creates its admin login via Supabase Auth
  sign-up and shows a one-time temp password to relay manually), deactivate/
  reactivate mosques, send a password-reset email to an admin.

## Decisions made on Section 11's open questions

1. **Launch city**: defaulted to Hyderabad (per Section 8's Urdu/Hindi/Telugu
   note) with 3 sample mosques seeded. No multi-city UI logic was needed — the
   search is just distance-over-active-mosques, city-agnostic already.
2. **Credential delivery**: no service-role key lives in the frontend (by
   design — it's the only thing that should never ship to a browser), so the
   super admin's "add mosque" flow creates the new admin's login via
   Supabase Auth's public sign-up and shows the temp password once for manual
   relay. If your Supabase project has "Confirm email" on, the new admin also
   needs to click the email confirmation link before that password works —
   see `docs/supabase/README.md`. Password *resets* go through a real
   Supabase-sent email instead of a shown password, which is arguably better
   practice anyway.
3. **Multiple Jumu'ah slots**: not built — `prayer_schedules` still models one
   `Jumuah` entry per effective window. If needed, this is a small schema
   change (allow multiple concurrent recurring rows for `Jumuah` with a label)
   rather than a redesign.
4. **Advance scheduling for overrides**: the admin UI does support it —
   overrides take an `effective_from` (and optional `effective_to`) date, so a
   Ramadan schedule can be entered ahead of time.

## Known gaps / follow-ups

- Manual locality/pincode search is plain client-side text matching against
  mosque name/address (no geocoding provider integrated) — fine at the scale
  of a curated launch, but real geocoding would improve it.
- `npm audit` on the frontend flags two Vite/esbuild advisories affecting the
  **dev server only** (not the production build output); fixing them requires
  a breaking Vite v8 upgrade, deferred as out of scope for this pass.
- I could not test the app against the live Supabase project or a live
  Vercel deploy from this session — this sandbox's network policy blocks
  both `*.supabase.co` and `api.vercel.com`. Everything here was verified by
  a local `npm run build` and a manual code review; please exercise the
  actually-deployed app and report back anything broken.
- `charity_requests`, `announcements`, `book_requests`, `qa_threads` are
  reserved in `docs/supabase/schema.sql` as empty tables per the roadmap
  (Section 9) but have no policies/UI wired up — as specified, out of scope
  for v1.

## Running the Express + JSON-file backend (reference implementation)

```bash
cd mosque-connect/backend
npm install
npm run seed   # creates 1 super admin + 3 sample Hyderabad mosques
npm start       # http://localhost:4000
```

Then point a copy of the frontend at it instead of Supabase — this variant
predates the Supabase rewrite, so `frontend/src/api/client.js` no longer
targets it; see git history for the version that did
(`fetch('/api/...')` calls with a `Bearer` token and a Vite dev-server proxy
to `:4000`) if you want to resurrect this path.

Seeded logins (all use password `ChangeMe123!` — change before any real deployment):
- Super admin: `superadmin@mosqueconnect.app`
- Mosque admins: `admin@masjidenoor.example`, `admin@tolimasjid.example`, `admin@alfalah.example`
