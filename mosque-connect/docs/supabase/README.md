# Supabase setup

These steps wire the frontend up to a real Supabase project — no separate
backend server needed. This is what the Vercel deployment uses.

## 1. Run the schema

Supabase Dashboard → SQL Editor → New query → paste the contents of
`schema.sql` → Run. This creates the tables, RLS policies, and seeds 3
sample Hyderabad mosques with recurring prayer times.

## 2. Bootstrap the first super admin

Auth users can't be created directly from SQL against a hosted project, so
this one step is manual:

1. Dashboard → Authentication → Users → **Add user** → enter an email +
   password, and check **Auto Confirm User** (so it can log in immediately
   without an email confirmation step).
2. Back in the SQL Editor, run (swap in the email you just used):

   ```sql
   insert into admin_profiles (id, role, mosque_id, email)
   select id, 'super_admin', null, email
   from auth.users
   where email = 'YOUR_SUPER_ADMIN_EMAIL';
   ```

3. Log into the app with that email/password — you'll land on `/superadmin`.

From here on, use the app's own "Add mosque" flow to onboard more mosques —
it creates the mosque admin's login for you (see note below on email
confirmation).

## 3. Note on admin sign-ups triggered from the app

The super admin's "Add mosque" form creates the new mosque admin's login via
Supabase Auth's public sign-up call (there's no service-role key in the
frontend, by design — the anon key is the only credential shipped to
browsers). If your project has **Confirm email** enabled (Dashboard →
Authentication → Settings — on by default for new projects), that new admin
account will need to click the confirmation link Supabase emails to them
before they can log in with the temp password shown in the UI. If you'd
rather they be usable immediately, turn **Confirm email** off in that same
settings page — reasonable for a curated v1 launch where you already know
and trust the admins you're onboarding.

## 4. Frontend environment variables

The frontend reads two Vite env vars — see `frontend/.env.example`:

```
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_OR_PUBLISHABLE_KEY
```

Set these in Vercel's Project Settings → Environment Variables when you
connect the repo (see the root `README.md` for the Vercel connection steps),
and in `frontend/.env` for local dev.
