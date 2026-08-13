import { useState } from 'react';
import { api } from '../api/client.js';

const PRAYER_ORDER = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha', 'Jumuah'];

// Recurring times (Section 5.2: "Fajr always 5:10 AM in winter") plus
// one-off dated overrides (Ramadan timings, a special Jumu'ah) — both
// backed by PrayerSchedule's effective_from/effective_to/is_recurring.
export default function PrayerTimesForm({ schedules, onChange }) {
  const recurring = Object.fromEntries(
    PRAYER_ORDER.map((name) => [
      name,
      schedules.find((s) => s.prayer_name === name && s.is_recurring)?.time || '',
    ])
  );
  const overrides = schedules.filter((s) => !s.is_recurring);

  const [times, setTimes] = useState(recurring);
  const [savingAll, setSavingAll] = useState(false);
  const [overrideForm, setOverrideForm] = useState({
    prayer_name: 'Jumuah',
    time: '',
    effective_from: '',
    effective_to: '',
  });
  const [error, setError] = useState(null);

  async function saveRecurring(e) {
    e.preventDefault();
    setSavingAll(true);
    setError(null);
    try {
      for (const name of PRAYER_ORDER) {
        if (times[name]) await api.setRecurringTime(name, times[name]);
      }
      onChange();
    } catch (e) {
      setError(e.message);
    } finally {
      setSavingAll(false);
    }
  }

  async function addOverride(e) {
    e.preventDefault();
    setError(null);
    try {
      await api.addOverride({
        ...overrideForm,
        effective_to: overrideForm.effective_to || undefined,
      });
      setOverrideForm({ prayer_name: 'Jumuah', time: '', effective_from: '', effective_to: '' });
      onChange();
    } catch (e) {
      setError(e.message);
    }
  }

  async function removeOverride(id) {
    await api.deleteSchedule(id);
    onChange();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={saveRecurring} className="rounded-lg border border-gray-200 bg-white p-4">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          Recurring prayer times
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {PRAYER_ORDER.map((name) => (
            <div key={name}>
              <label className="block text-xs font-medium text-gray-600">
                {name === 'Jumuah' ? "Jumu'ah" : name}
              </label>
              <input
                type="time"
                value={times[name]}
                onChange={(e) => setTimes({ ...times, [name]: e.target.value })}
                className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
              />
            </div>
          ))}
        </div>
        <button
          type="submit"
          disabled={savingAll}
          className="mt-4 rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {savingAll ? 'Saving…' : 'Save recurring times'}
        </button>
      </form>

      <div className="rounded-lg border border-gray-200 bg-white p-4">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          One-off overrides (Ramadan, special Jumu'ah, etc.)
        </h3>

        {overrides.length > 0 && (
          <ul className="mt-3 divide-y divide-gray-100">
            {overrides.map((o) => (
              <li key={o.id} className="flex items-center justify-between py-2 text-sm">
                <span>
                  <strong>{o.prayer_name === 'Jumuah' ? "Jumu'ah" : o.prayer_name}</strong> —{' '}
                  {o.time} ({o.effective_from} → {o.effective_to || 'ongoing'})
                </span>
                <button
                  onClick={() => removeOverride(o.id)}
                  className="text-xs text-red-600 hover:underline"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={addOverride} className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <select
            value={overrideForm.prayer_name}
            onChange={(e) => setOverrideForm({ ...overrideForm, prayer_name: e.target.value })}
            className="rounded-md border border-gray-300 px-2 py-1.5 text-sm"
          >
            {PRAYER_ORDER.map((name) => (
              <option key={name} value={name}>
                {name === 'Jumuah' ? "Jumu'ah" : name}
              </option>
            ))}
          </select>
          <input
            type="time"
            required
            value={overrideForm.time}
            onChange={(e) => setOverrideForm({ ...overrideForm, time: e.target.value })}
            className="rounded-md border border-gray-300 px-2 py-1.5 text-sm"
          />
          <input
            type="date"
            required
            title="Effective from"
            value={overrideForm.effective_from}
            onChange={(e) => setOverrideForm({ ...overrideForm, effective_from: e.target.value })}
            className="rounded-md border border-gray-300 px-2 py-1.5 text-sm"
          />
          <input
            type="date"
            title="Effective to (optional)"
            value={overrideForm.effective_to}
            onChange={(e) => setOverrideForm({ ...overrideForm, effective_to: e.target.value })}
            className="rounded-md border border-gray-300 px-2 py-1.5 text-sm"
          />
          <button
            type="submit"
            className="col-span-2 rounded-md bg-gray-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-900 sm:col-span-4"
          >
            Add override
          </button>
        </form>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
