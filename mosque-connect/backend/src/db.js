import { JSONFilePreset } from 'lowdb/node';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = path.join(__dirname, 'data', 'db.json');

const defaultData = {
  mosques: [],
  prayerSchedules: [],
  adminUsers: [],
  // Future-ready tables (Section 9 roadmap) — reserved shape only, not exposed via API in v1.
  charityRequests: [],
  announcements: [],
  bookRequests: [],
  qaThreads: [],
};

export const db = await JSONFilePreset(DB_FILE, defaultData);

export async function persist() {
  await db.write();
}
