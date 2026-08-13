import { useEffect, useState, useCallback } from 'react';
import { api } from '../api/client.js';

const emptyForm = {
  name: '',
  address: '',
  latitude: '',
  longitude: '',
  description: '',
  admin_email: '',
  admin_phone: '',
};

// Super admin flow (Section 5.3): add curated mosques one at a time, each
// with an auto-created admin login; deactivate mosques; reset admin access.
export default function SuperAdminDashboard() {
  const [mosques, setMosques] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [creating, setCreating] = useState(false);
  const [credentials, setCredentials] = useState(null);
  const [resetNotice, setResetNotice] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const { mosques: all } = await api.listAllMosques();
      setMosques(all);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setCredentials(null);
    setResetNotice(null);
    try {
      const result = await api.createMosque({
        ...form,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
      });
      setCredentials({ email: result.admin.email, password: result.temp_password });
      setForm(emptyForm);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setCreating(false);
    }
  }

  async function toggleStatus(mosque) {
    const next = mosque.status === 'active' ? 'inactive' : 'active';
    await api.updateMosqueStatus(mosque.id, next);
    load();
  }

  async function resetPassword(admin) {
    setError(null);
    setCredentials(null);
    try {
      const result = await api.resetAdminPassword(admin.id);
      setResetNotice(result.admin.email);
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Super Admin</h1>
        <p className="mt-1 text-sm text-gray-500">
          Curated launch — add mosques manually, public self-registration is a future phase.
        </p>
      </div>

      <form onSubmit={handleCreate} className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          Add a mosque
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            required
            placeholder="Mosque name"
            className="rounded-md border border-gray-300 px-3 py-2 text-sm sm:col-span-2"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            required
            placeholder="Address"
            className="rounded-md border border-gray-300 px-3 py-2 text-sm sm:col-span-2"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
          <input
            required
            type="number"
            step="any"
            placeholder="Latitude"
            className="rounded-md border border-gray-300 px-3 py-2 text-sm"
            value={form.latitude}
            onChange={(e) => setForm({ ...form, latitude: e.target.value })}
          />
          <input
            required
            type="number"
            step="any"
            placeholder="Longitude"
            className="rounded-md border border-gray-300 px-3 py-2 text-sm"
            value={form.longitude}
            onChange={(e) => setForm({ ...form, longitude: e.target.value })}
          />
          <textarea
            placeholder="Description (optional)"
            className="rounded-md border border-gray-300 px-3 py-2 text-sm sm:col-span-2"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <input
            required
            type="email"
            placeholder="Admin email"
            className="rounded-md border border-gray-300 px-3 py-2 text-sm"
            value={form.admin_email}
            onChange={(e) => setForm({ ...form, admin_email: e.target.value })}
          />
          <input
            placeholder="Admin phone (optional)"
            className="rounded-md border border-gray-300 px-3 py-2 text-sm"
            value={form.admin_phone}
            onChange={(e) => setForm({ ...form, admin_phone: e.target.value })}
          />
        </div>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={creating}
          className="mt-4 rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {creating ? 'Adding…' : 'Add mosque'}
        </button>
      </form>

      {credentials && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">
            Admin login created — relay these to the mosque admin. If your Supabase project has
            "Confirm email" enabled, they'll need to click the confirmation link Supabase just
            emailed them before this password works.
          </p>
          <p className="mt-2 font-mono">{credentials.email}</p>
          <p className="font-mono">{credentials.password}</p>
        </div>
      )}

      {resetNotice && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Password reset email sent to <span className="font-mono">{resetNotice}</span>.
        </div>
      )}

      <div className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          All mosques
        </h2>
        <ul className="mt-3 divide-y divide-gray-100">
          {mosques.map((m) => (
            <li key={m.id} className="py-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {m.name}{' '}
                    <span
                      className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                        m.status === 'active'
                          ? 'bg-brand-50 text-brand-700'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {m.status}
                    </span>
                  </p>
                  <p className="text-xs text-gray-500">{m.address}</p>
                </div>
                <button
                  onClick={() => toggleStatus(m)}
                  className="text-xs text-gray-600 hover:underline"
                >
                  {m.status === 'active' ? 'Deactivate' : 'Reactivate'}
                </button>
              </div>
              {m.admins?.map((a) => (
                <div key={a.id} className="mt-1 flex items-center justify-between text-xs text-gray-500">
                  <span>{a.email}</span>
                  <button onClick={() => resetPassword(a)} className="text-brand-700 hover:underline">
                    Reset password
                  </button>
                </div>
              ))}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
