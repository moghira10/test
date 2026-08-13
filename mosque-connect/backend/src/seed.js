import bcrypt from 'bcryptjs';
import { randomUUID as uuid } from 'node:crypto';
import { db, persist } from './db.js';

// Seeds a super admin login plus a small curated set of Hyderabad mosques
// (Section 11.1 default: launch city is Hyderabad, per Section 8's mention
// of Urdu/Hindi/Telugu as the relevant future locales) so the app has data
// to browse out of the box. Run with `npm run seed`.

const DEV_PASSWORD = 'ChangeMe123!';

async function seed() {
  if (db.data.adminUsers.length > 0 || db.data.mosques.length > 0) {
    console.log('Database already has data — skipping seed. Delete src/data/db.json to reseed.');
    return;
  }

  const superAdmin = {
    id: uuid(),
    mosque_id: null,
    email: 'superadmin@mosqueconnect.app',
    phone_number: null,
    auth_credential: await bcrypt.hash(DEV_PASSWORD, 10),
    role: 'super_admin',
    created_at: new Date().toISOString(),
  };
  db.data.adminUsers.push(superAdmin);

  const mosques = [
    {
      name: 'Masjid-e-Noor',
      address: 'Road No. 12, Banjara Hills, Hyderabad, Telangana',
      latitude: 17.4126,
      longitude: 78.4483,
      description: 'A welcoming neighborhood mosque with daily congregational prayers.',
      email: 'admin@masjidenoor.example',
    },
    {
      name: 'Toli Masjid',
      address: 'Karwan, Hyderabad, Telangana',
      latitude: 17.3766,
      longitude: 78.4497,
      description: 'Historic mosque serving the Karwan community.',
      email: 'admin@tolimasjid.example',
    },
    {
      name: 'Masjid Al-Falah',
      address: 'Tolichowki, Hyderabad, Telangana',
      latitude: 17.3958,
      longitude: 78.4065,
      description: 'Active mosque with regular Jumu\'ah khutbahs.',
      email: 'admin@alfalah.example',
    },
  ];

  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const recurringTimes = {
    Fajr: '05:10',
    Dhuhr: '12:30',
    Asr: '16:45',
    Maghrib: '18:40',
    Isha: '20:00',
    Jumuah: '13:15',
  };

  for (const m of mosques) {
    const mosque = {
      id: uuid(),
      name: m.name,
      address: m.address,
      latitude: m.latitude,
      longitude: m.longitude,
      description: m.description,
      photo_url: null,
      contact_phone: null,
      contact_visible: false,
      status: 'active',
      created_at: now,
      updated_at: now,
    };
    db.data.mosques.push(mosque);

    for (const [prayer_name, time] of Object.entries(recurringTimes)) {
      db.data.prayerSchedules.push({
        id: uuid(),
        mosque_id: mosque.id,
        prayer_name,
        time,
        effective_from: today,
        effective_to: null,
        is_recurring: true,
        updated_at: now,
      });
    }

    db.data.adminUsers.push({
      id: uuid(),
      mosque_id: mosque.id,
      email: m.email,
      phone_number: null,
      auth_credential: await bcrypt.hash(DEV_PASSWORD, 10),
      role: 'mosque_admin',
      created_at: now,
    });
  }

  await persist();

  console.log('Seeded 1 super admin and 3 mosques.\n');
  console.log('Super admin login:');
  console.log(`  email:    ${superAdmin.email}`);
  console.log(`  password: ${DEV_PASSWORD}\n`);
  console.log('Mosque admin logins (same password for all):');
  for (const m of mosques) console.log(`  ${m.email}`);
  console.log(`  password: ${DEV_PASSWORD}`);
}

await seed();
process.exit(0);
