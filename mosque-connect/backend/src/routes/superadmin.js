import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db, persist } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const uuid = crypto.randomUUID;
const router = Router();
router.use(requireAuth, requireRole('super_admin'));

// Generates a temporary password for a newly-onboarded mosque admin. v1 has
// no email/SMS provider wired up (Section 5.3 step 2 says "sends
// credentials" — that delivery step is a TODO), so the super admin route
// returns the plaintext temp password once, to relay to the admin manually.
function generateTempPassword() {
  return crypto.randomBytes(6).toString('base64url');
}

router.get('/mosques', (req, res) => {
  const mosques = db.data.mosques.map((m) => ({
    ...m,
    admins: db.data.adminUsers
      .filter((a) => a.mosque_id === m.id)
      .map((a) => ({ id: a.id, email: a.email })),
  }));
  res.json({ mosques });
});

// Super admin curates the launch set by adding mosques one at a time
// (Section 3/5.3) — public self-registration is deferred to Phase 6.
router.post('/mosques', async (req, res) => {
  const { name, address, latitude, longitude, description, admin_email, admin_phone } =
    req.body || {};

  if (!name || !address || latitude === undefined || longitude === undefined || !admin_email) {
    return res.status(400).json({
      error: 'name, address, latitude, longitude and admin_email are required',
    });
  }

  if (db.data.adminUsers.some((a) => a.email.toLowerCase() === admin_email.toLowerCase())) {
    return res.status(409).json({ error: 'An admin with this email already exists' });
  }

  const now = new Date().toISOString();
  const mosque = {
    id: uuid(),
    name,
    address,
    latitude: Number(latitude),
    longitude: Number(longitude),
    description: description || null,
    photo_url: null,
    contact_phone: admin_phone || null,
    contact_visible: false,
    status: 'active',
    created_at: now,
    updated_at: now,
  };
  db.data.mosques.push(mosque);

  const tempPassword = generateTempPassword();
  const admin = {
    id: uuid(),
    mosque_id: mosque.id,
    email: admin_email,
    phone_number: admin_phone || null,
    auth_credential: await bcrypt.hash(tempPassword, 10),
    role: 'mosque_admin',
    created_at: now,
  };
  db.data.adminUsers.push(admin);

  await persist();
  res.status(201).json({
    mosque,
    admin: { id: admin.id, email: admin.email, role: admin.role },
    temp_password: tempPassword,
  });
});

router.put('/mosques/:id', async (req, res) => {
  const mosque = db.data.mosques.find((m) => m.id === req.params.id);
  if (!mosque) return res.status(404).json({ error: 'Mosque not found' });

  const fields = [
    'name',
    'address',
    'latitude',
    'longitude',
    'description',
    'photo_url',
    'contact_phone',
    'contact_visible',
  ];
  for (const f of fields) {
    if (req.body?.[f] !== undefined) mosque[f] = req.body[f];
  }
  mosque.updated_at = new Date().toISOString();

  await persist();
  res.json({ mosque });
});

// Take a mosque offline (or reactivate it) — Section 4/5.3.
router.put('/mosques/:id/status', async (req, res) => {
  const mosque = db.data.mosques.find((m) => m.id === req.params.id);
  if (!mosque) return res.status(404).json({ error: 'Mosque not found' });

  const { status } = req.body || {};
  if (!['active', 'inactive'].includes(status)) {
    return res.status(400).json({ error: "status must be 'active' or 'inactive'" });
  }

  mosque.status = status;
  mosque.updated_at = new Date().toISOString();
  await persist();
  res.json({ mosque });
});

// Reset a mosque admin's access (Section 5.3 step 3).
router.post('/admins/:id/reset', async (req, res) => {
  const admin = db.data.adminUsers.find((a) => a.id === req.params.id);
  if (!admin) return res.status(404).json({ error: 'Admin not found' });

  const tempPassword = generateTempPassword();
  admin.auth_credential = await bcrypt.hash(tempPassword, 10);
  await persist();
  res.json({ admin: { id: admin.id, email: admin.email }, temp_password: tempPassword });
});

export default router;
