import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db.js';
import { JWT_SECRET } from '../middleware/auth.js';

const router = Router();

// Admins log in with email + password (Section 4/5.2). Regular users never
// authenticate in v1.
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }

  const admin = db.data.adminUsers.find(
    (a) => a.email.toLowerCase() === String(email).toLowerCase()
  );
  if (!admin) return res.status(401).json({ error: 'Invalid credentials' });

  const valid = await bcrypt.compare(password, admin.auth_credential);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  const token = jwt.sign(
    { adminId: admin.id, role: admin.role, mosqueId: admin.mosque_id },
    JWT_SECRET,
    { expiresIn: '12h' }
  );

  res.json({
    token,
    admin: {
      id: admin.id,
      email: admin.email,
      role: admin.role,
      mosqueId: admin.mosque_id,
    },
  });
});

export default router;
