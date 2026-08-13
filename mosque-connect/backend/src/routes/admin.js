import { Router } from 'express';
import { randomUUID as uuid } from 'node:crypto';
import { db, persist } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { PRAYER_NAMES } from '../utils/prayerTimes.js';

const router = Router();
router.use(requireAuth, requireRole('mosque_admin'));

function myMosque(req) {
  return db.data.mosques.find((m) => m.id === req.admin.mosqueId);
}

router.get('/mosque', (req, res) => {
  const mosque = myMosque(req);
  if (!mosque) return res.status(404).json({ error: 'Mosque not found' });
  res.json({ mosque });
});

// Admin edits their mosque's profile (name/address/description/photo/contact),
// Section 5.2 step 2-3.
router.put('/mosque', async (req, res) => {
  const mosque = myMosque(req);
  if (!mosque) return res.status(404).json({ error: 'Mosque not found' });

  const { name, address, latitude, longitude, description, photo_url, contact_phone, contact_visible } =
    req.body || {};

  if (name !== undefined) mosque.name = name;
  if (address !== undefined) mosque.address = address;
  if (latitude !== undefined) mosque.latitude = Number(latitude);
  if (longitude !== undefined) mosque.longitude = Number(longitude);
  if (description !== undefined) mosque.description = description;
  if (photo_url !== undefined) mosque.photo_url = photo_url;
  if (contact_phone !== undefined) mosque.contact_phone = contact_phone;
  if (contact_visible !== undefined) mosque.contact_visible = Boolean(contact_visible);
  mosque.updated_at = new Date().toISOString();

  await persist();
  res.json({ mosque });
});

router.get('/prayer-schedule', (req, res) => {
  const mosque = myMosque(req);
  if (!mosque) return res.status(404).json({ error: 'Mosque not found' });
  const schedules = db.data.prayerSchedules.filter((s) => s.mosque_id === mosque.id);
  res.json({ schedules });
});

// Sets the standing recurring time for a prayer (e.g. "Fajr always 5:10 AM
// in winter") — Section 5.2 step 4. Keeps a single recurring row per prayer
// so the admin form stays a simple 6-field weekly schedule.
router.put('/prayer-schedule/recurring', async (req, res) => {
  const mosque = myMosque(req);
  const { prayer_name, time } = req.body || {};
  if (!PRAYER_NAMES.includes(prayer_name) || !/^\d{2}:\d{2}$/.test(time || '')) {
    return res.status(400).json({ error: 'prayer_name and time (HH:MM) are required' });
  }

  let entry = db.data.prayerSchedules.find(
    (s) => s.mosque_id === mosque.id && s.prayer_name === prayer_name && s.is_recurring
  );

  const now = new Date().toISOString();
  if (entry) {
    entry.time = time;
    entry.updated_at = now;
  } else {
    entry = {
      id: uuid(),
      mosque_id: mosque.id,
      prayer_name,
      time,
      effective_from: now.slice(0, 10),
      effective_to: null,
      is_recurring: true,
      updated_at: now,
    };
    db.data.prayerSchedules.push(entry);
  }

  await persist();
  res.json({ schedule: entry });
});

// Adds a one-off override for a dated window (Ramadan timings, a special
// Jumu'ah) — Section 5.2 step 4 / 6.PrayerSchedule.effective_from/to.
router.post('/prayer-schedule/override', async (req, res) => {
  const mosque = myMosque(req);
  const { prayer_name, time, effective_from, effective_to } = req.body || {};
  if (
    !PRAYER_NAMES.includes(prayer_name) ||
    !/^\d{2}:\d{2}$/.test(time || '') ||
    !/^\d{4}-\d{2}-\d{2}$/.test(effective_from || '')
  ) {
    return res.status(400).json({
      error: 'prayer_name, time (HH:MM) and effective_from (YYYY-MM-DD) are required',
    });
  }

  const entry = {
    id: uuid(),
    mosque_id: mosque.id,
    prayer_name,
    time,
    effective_from,
    effective_to: effective_to || null,
    is_recurring: false,
    updated_at: new Date().toISOString(),
  };
  db.data.prayerSchedules.push(entry);
  await persist();
  res.status(201).json({ schedule: entry });
});

router.delete('/prayer-schedule/:id', async (req, res) => {
  const mosque = myMosque(req);
  const idx = db.data.prayerSchedules.findIndex(
    (s) => s.id === req.params.id && s.mosque_id === mosque.id
  );
  if (idx === -1) return res.status(404).json({ error: 'Schedule entry not found' });

  db.data.prayerSchedules.splice(idx, 1);
  await persist();
  res.status(204).end();
});

export default router;
