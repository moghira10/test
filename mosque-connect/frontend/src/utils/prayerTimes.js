export const PRAYER_NAMES = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha', 'Jumuah'];

// Resolves the currently-effective time for each prayer, given a mosque's
// full prayer_schedules history (recurring rows + dated overrides). A
// one-off override (is_recurring=false) with a matching date window beats a
// recurring entry; among ties the most recently-set effective_from wins.
// Ported from the (now reference-only) Express backend's utils/prayerTimes.js
// — now run client-side since Supabase RLS serves raw rows, not a resolved view.
export function resolveEffectiveSchedule(schedules, onDate = new Date()) {
  const today = onDate.toISOString().slice(0, 10);

  const resolved = {};
  for (const name of PRAYER_NAMES) {
    const candidates = schedules.filter((s) => {
      if (s.prayer_name !== name) return false;
      if (s.effective_from > today) return false;
      if (s.effective_to && s.effective_to < today) return false;
      return true;
    });

    if (candidates.length === 0) continue;

    candidates.sort((a, b) => {
      if (a.is_recurring !== b.is_recurring) return a.is_recurring ? 1 : -1;
      return b.effective_from.localeCompare(a.effective_from);
    });

    resolved[name] = candidates[0];
  }

  return resolved;
}
