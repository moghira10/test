import { Router } from 'express';
import { db } from '../db.js';
import { haversineDistanceKm } from '../utils/distance.js';
import { resolveEffectiveSchedule, PRAYER_NAMES } from '../utils/prayerTimes.js';

const router = Router();

function toPublicMosque(m) {
  return {
    id: m.id,
    name: m.name,
    address: m.address,
    latitude: m.latitude,
    longitude: m.longitude,
    description: m.description || null,
    photo_url: m.photo_url || null,
    contact_phone: m.contact_visible ? m.contact_phone || null : null,
  };
}

// GET /api/mosques?lat=&lng=&q=
// - lat/lng present: sorted by straight-line (Haversine) distance, Section 7.
// - q present (no lat/lng, or in addition to it): text fallback over
//   name/address for users who deny location or are searching a different
//   area (e.g. a parent's neighborhood), per Section 7.
router.get('/', (req, res) => {
  const { lat, lng, q } = req.query;
  let mosques = db.data.mosques.filter((m) => m.status === 'active');

  if (q) {
    const needle = String(q).toLowerCase();
    mosques = mosques.filter(
      (m) =>
        m.name.toLowerCase().includes(needle) ||
        m.address.toLowerCase().includes(needle)
    );
  }

  const hasCoords = lat !== undefined && lng !== undefined && lat !== '' && lng !== '';
  const results = mosques.map((m) => {
    const base = toPublicMosque(m);
    if (hasCoords) {
      base.distance_km = Math.round(
        haversineDistanceKm(Number(lat), Number(lng), m.latitude, m.longitude) * 10
      ) / 10;
    }
    return base;
  });

  if (hasCoords) {
    results.sort((a, b) => a.distance_km - b.distance_km);
  } else {
    results.sort((a, b) => a.name.localeCompare(b.name));
  }

  res.json({ mosques: results });
});

router.get('/:id', (req, res) => {
  const mosque = db.data.mosques.find((m) => m.id === req.params.id && m.status === 'active');
  if (!mosque) return res.status(404).json({ error: 'Mosque not found' });

  const schedules = db.data.prayerSchedules.filter((s) => s.mosque_id === mosque.id);
  const resolved = resolveEffectiveSchedule(schedules);

  const prayerTimes = {};
  let lastUpdated = null;
  for (const name of PRAYER_NAMES) {
    const entry = resolved[name];
    prayerTimes[name] = entry ? entry.time : null;
    if (entry && (!lastUpdated || entry.updated_at > lastUpdated)) {
      lastUpdated = entry.updated_at;
    }
  }

  res.json({
    ...toPublicMosque(mosque),
    prayer_times: prayerTimes,
    prayer_times_last_updated: lastUpdated,
  });
});

export default router;
