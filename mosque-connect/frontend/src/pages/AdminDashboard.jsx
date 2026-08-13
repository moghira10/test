import { useEffect, useState, useCallback } from 'react';
import { api } from '../api/client.js';
import PrayerTimesForm from '../components/PrayerTimesForm.jsx';

export default function AdminDashboard() {
  const [mosque, setMosque] = useState(null);
  const [schedules, setSchedules] = useState([]);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const [{ mosque: m }, { schedules: s }] = await Promise.all([
        api.getMyMosque(),
        api.getMySchedule(),
      ]);
      setMosque(m);
      setForm(m);
      setSchedules(s);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveProfile(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { mosque: updated } = await api.updateMyMosque({
        name: form.name,
        address: form.address,
        latitude: form.latitude,
        longitude: form.longitude,
        description: form.description,
        photo_url: form.photo_url,
        contact_phone: form.contact_phone,
        contact_visible: form.contact_visible,
      });
      setMosque(updated);
      setSavedAt(new Date());
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  if (error && !mosque) return <p className="text-sm text-red-600">{error}</p>;
  if (!mosque || !form) return <p className="text-sm text-gray-500">Loading…</p>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-bold text-gray-900">{mosque.name} — Admin</h1>
        <p className="mt-1 text-sm text-gray-500">
          Changes here go live to visitors immediately after saving.
        </p>
      </div>

      <form onSubmit={saveProfile} className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          Mosque profile
        </h2>
        <div className="mt-3 space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-600">Name</label>
            <input
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600">Address</label>
            <input
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600">Latitude</label>
              <input
                type="number"
                step="any"
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600">Longitude</label>
              <input
                type="number"
                step="any"
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600">Description</label>
            <textarea
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              rows={3}
              value={form.description || ''}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600">Photo URL (optional)</label>
            <input
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              value={form.photo_url || ''}
              onChange={(e) => setForm({ ...form, photo_url: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600">Contact phone</label>
            <input
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              value={form.contact_phone || ''}
              onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={!!form.contact_visible}
              onChange={(e) => setForm({ ...form, contact_visible: e.target.checked })}
            />
            Show contact phone publicly
          </label>
        </div>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="mt-4 rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save profile'}
        </button>
        {savedAt && (
          <span className="ml-3 text-xs text-gray-500">
            Saved at {savedAt.toLocaleTimeString()}
          </span>
        )}
      </form>

      <PrayerTimesForm schedules={schedules} onChange={load} />
    </div>
  );
}
