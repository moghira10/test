# Mosque Connect — Product & Technical Spec (v1)

## 1. One-line summary
A mobile-friendly web app that lets a Muslim user find nearby mosques and see prayer times set directly by that mosque's admin — with a roadmap toward charity requests, announcements, book requests, and imam Q&A.

## 2. Goals
- Give users **accurate, mosque-specific** prayer times (not generic calculated times) — sourced from the mosque admin, not an algorithm.
- Give each mosque a lightweight admin panel to publish/update prayer times and basic info, with no technical skill required.
- Launch curated: you personally onboard a small set of mosques (start with your own city/area) before opening self-registration.
- Build the data model and admin tooling now so future features (charity, announcements, books, Q&A) can be added without re-architecting.

## 3. Out of scope for v1 (explicitly deferred)
- Charity/donation requests
- Local announcements feed
- Book request/lending
- Imam Q&A
- Native iOS/Android apps
- Public self-registration for mosques (admin adds mosques manually in v1)

These are all in the data model as future-ready but **not built** in v1. See Section 9.

## 4. User roles
| Role | Who | Capabilities in v1 |
|---|---|---|
| **Visitor/User** | Any community member, no login required for browsing | Search/browse nearby mosques, view prayer times & info |
| **Mosque Admin** | Person you onboard per mosque | Log in, edit their mosque's profile + prayer times |
| **Super Admin (you)** | You | Add new mosques, create/reset admin logins, edit any mosque, take mosques offline |

No login is required for regular users in v1 — this maximizes reach. Admin accounts are the only authenticated accounts.

## 5. Core user flows

### 5.1 Visitor flow
1. User opens the app → browser asks for location permission (or user searches a locality/pincode manually as fallback).
2. App shows a list (and optionally map view) of mosques sorted by distance.
3. User taps a mosque → sees: name, address, photo (optional), 5 daily prayer times + Jumu'ah time, last-updated timestamp, admin contact (optional, admin-controlled visibility).

### 5.2 Mosque Admin flow
1. Admin logs in with email + password.
2. Admin lands on a simple form: today's/this-week's 5 prayer times + Jumu'ah time, mosque name/address/description, optional photo.
3. Admin hits Save → visible to users within seconds.
4. Admin can set **recurring times** (e.g., "Fajr always 5:10 AM in winter") or update daily — v1 should support both a simple recurring schedule and one-off overrides (e.g., Ramadan timings, special Jumu'ah).

### 5.3 Super Admin flow
1. Add a new mosque (name, address/geo-coordinates, admin's phone/email).
2. System auto-creates an admin login and sends credentials.
3. Can deactivate a mosque or reset an admin's access.

## 6. Data model (v1, built future-ready)

```
Mosque
- id
- name
- address (free text)
- latitude, longitude
- description (optional)
- photo_url (optional)
- contact_phone (optional, visibility toggle)
- status: active | inactive
- created_at
PrayerSchedule
- id
- mosque_id (FK)
- prayer_name: Fajr | Dhuhr | Asr | Maghrib | Isha | Jumuah
- time (HH:MM)
- effective_from (date) — supports scheduling changes in advance
- effective_to (nullable) — supports temporary overrides (e.g. Ramadan)
- is_recurring (bool)
- updated_at
AdminUser
- id
- mosque_id (FK)
- phone_number or email
- auth_credential
- role: mosque_admin | super_admin
- created_at
# Future-ready, not built in v1 — reserve the schema shape only
CharityRequest (mosque_id, title, description, target_amount, status)
Announcement (mosque_id, title, body, posted_at, expires_at)
BookRequest (mosque_id, title, requested_by, status)
QAThread (mosque_id, question, answer, answered_by, posted_at)
```

Designing `Mosque` and `AdminUser` as the central objects now means every future feature just hangs a new table off `mosque_id` — no rework needed.

## 7. Location & search
- Use browser geolocation (`navigator.geolocation`) with a manual address/pincode search fallback (required — many users will deny location permission or browse for a mosque near a different place, e.g. their parents' or in-laws' area).
- Sort by straight-line distance in v1 (Haversine formula) — no need for a routing API at this stage.
- Since mosques are manually onboarded and few in number initially, a simple distance calculation over all active mosques is fine; no need for geospatial indexing until the mosque count is large (100+).

## 8. Non-functional requirements
- **Mobile-first responsive design** — most users will be on phones, in-browser, likely with average network conditions (design for fast load, minimal data).
- **Multilingual-ready**: v1 can launch in English, but structure text content so Urdu/Hindi/Telugu (relevant for your Hyderabad launch area) can be added without a rebuild.
- **Prayer time accuracy trust**: display a clear "last updated by mosque" timestamp so users know if a mosque hasn't updated in a while.
- **No user login required** to browse — this is a deliberate low-friction choice for adoption.

## 9. Suggested phased roadmap
- **Phase 1 (this spec):** Mosque directory + admin-entered prayer times.
- **Phase 2:** Local announcements (mosque admin posts text updates — Eid announcements, event notices).
- **Phase 3:** Charity/donation requests (starts as a "request + contact admin" flow, not in-app payment, to avoid handling money/compliance early).
- **Phase 4:** Book requests (community members request/lend Islamic books via the mosque).
- **Phase 5:** Imam Q&A (moderated Q&A per mosque, or shared across mosques).
- **Phase 6:** Mosque self-registration (once you've validated the model with curated mosques).

## 10. Suggested tech stack (a starting recommendation, not a requirement)
- Frontend: React + Tailwind (mobile-first)
- Backend: Node.js/Express or a BaaS like Supabase (Postgres + built-in auth + storage — good fit here since the schema is simple and you want to move fast)
- Auth: Email + password for admins (via Supabase Auth or Firebase Auth) — no login for regular users
- Hosting: Vercel/Netlify (frontend) + Supabase/Render (backend)

## 11. Open questions to resolve before coding starts
1. **How many mosques and which city/area** for the curated launch — this affects whether you need multi-city support in v1 or can hardcode to one city.
2. **Photo hosting** — do you want mosque photos in v1, or is that a nice-to-have for later?
3. **Jumu'ah handling** — some mosques have multiple Jumu'ah slots (multiple khutbahs); does the schema need to support more than one Jumu'ah time per mosque?
4. **Ramadan/special-occasion timing overrides** — how far in advance should admins be able to schedule future changes (the `effective_from`/`effective_to` fields above support this, but worth confirming the admin UI needs it for v1 or can wait)?

---

See `../README.md` for how these were resolved for the v1 build in this repo.
