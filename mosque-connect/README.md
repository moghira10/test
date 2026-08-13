# Mosque Connect (v1)

A mobile-friendly web app for finding nearby mosques and viewing prayer times set
directly by each mosque's admin. Implements the flows in `Mosque Connect — Product
& Technical Spec (v1)`, Section 5.

## Stack

- **Backend**: Node.js + Express, JSON file datastore (`lowdb`), JWT auth for admins,
  bcrypt password hashing.
- **Frontend**: React + Vite + Tailwind CSS, React Router.

The spec's Section 10 suggested Supabase; this build uses a self-contained
Express + JSON-file backend instead so it runs with no external account or
service setup. The data model in Section 6 (`Mosque`, `PrayerSchedule`,
`AdminUser`, plus the reserved-but-unbuilt `CharityRequest` /
`Announcement` / `BookRequest` / `QAThread` shapes) is unchanged — swapping
the storage layer for Postgres/Supabase later is a backend-only change.

## Project layout

```
mosque-connect/
  backend/    Express API, JSON datastore, seed script
  frontend/   React app (visitor, mosque admin, super admin views)
```

## Running locally

**Backend**
```bash
cd mosque-connect/backend
npm install
npm run seed   # creates 1 super admin + 3 sample Hyderabad mosques
npm start       # http://localhost:4000
```

**Frontend** (separate terminal)
```bash
cd mosque-connect/frontend
npm install
npm run dev     # http://localhost:5173, proxies /api to :4000
```

Seeded logins (all use password `ChangeMe123!` — change before any real deployment):
- Super admin: `superadmin@mosqueconnect.app`
- Mosque admins: `admin@masjidenoor.example`, `admin@tolimasjid.example`, `admin@alfalah.example`

## What's implemented (Section 5 flows)

- **Visitor**: geolocation-based mosque search sorted by Haversine distance, with a
  text search fallback (area/locality/pincode) for denied-location or
  browsing-a-different-area cases. Mosque detail page shows all 5 daily prayers +
  Jumu'ah, description, optional photo/contact, and a "last updated by mosque"
  timestamp.
- **Mosque admin**: email+password login; edit mosque profile; set recurring
  prayer times; add one-off dated overrides (e.g. Ramadan timings, a special
  Jumu'ah) via `PrayerSchedule.effective_from`/`effective_to`.
- **Super admin**: add a mosque (auto-creates its admin login and returns a
  one-time temp password to relay manually — see open question 2 below),
  deactivate/reactivate mosques, reset an admin's password.

## Decisions made on Section 11's open questions

1. **Launch city**: defaulted to Hyderabad (per Section 8's Urdu/Hindi/Telugu
   note) with 3 sample mosques seeded. No multi-city UI logic was needed — the
   search is just distance-over-active-mosques, city-agnostic already.
2. **Credential delivery**: no email/SMS provider is wired up. `POST
   /api/superadmin/mosques` and the password-reset endpoint return the
   plaintext temp password once in the API response for the super admin to
   relay manually. Wiring a real provider (e.g. via Supabase Auth or an email
   API) is a follow-up, not a v1 blocker.
3. **Multiple Jumu'ah slots**: not built — `PrayerSchedule` still models one
   `Jumuah` entry per effective window. If needed, this is a small schema
   change (allow multiple concurrent recurring rows for `Jumuah` with a label)
   rather than a redesign.
4. **Advance scheduling for overrides**: the admin UI does support it —
   overrides take an `effective_from` (and optional `effective_to`) date, so a
   Ramadan schedule can be entered ahead of time.

## Known gaps / follow-ups

- Manual locality/pincode search is plain text matching against mosque
  name/address (no geocoding provider integrated) — fine at the scale of a
  curated launch, but real geocoding would improve it.
- `npm audit` on the frontend flags two Vite/esbuild advisories affecting the
  **dev server only** (not the production build output); fixing them requires
  a breaking Vite v8 upgrade, deferred as out of scope for this pass.
- Credential delivery (item 2 above) is a manual hand-off in v1.
- `CharityRequest`, `Announcement`, `BookRequest`, `QAThread` are reserved in
  `backend/src/db.js` as empty collections per the roadmap (Section 9) but have
  no routes/UI — as specified, out of scope for v1.
