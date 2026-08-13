import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api/client.js';

const PRAYER_ORDER = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha', 'Jumuah'];

function formatLastUpdated(iso) {
  if (!iso) return 'Not yet set by the mosque';
  const date = new Date(iso);
  return `Last updated by mosque: ${date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })}`;
}

export default function MosqueDetail() {
  const { id } = useParams();
  const [mosque, setMosque] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api
      .getMosque(id)
      .then(setMosque)
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) {
    return (
      <div>
        <p className="text-sm text-red-600">{error}</p>
        <Link to="/" className="mt-2 inline-block text-sm text-brand-700 hover:underline">
          ← Back to mosque list
        </Link>
      </div>
    );
  }

  if (!mosque) return <p className="text-sm text-gray-500">Loading…</p>;

  return (
    <div>
      <Link to="/" className="text-sm text-brand-700 hover:underline">
        ← Back to mosque list
      </Link>

      {mosque.photo_url && (
        <img
          src={mosque.photo_url}
          alt={mosque.name}
          className="mt-3 h-48 w-full rounded-lg object-cover"
        />
      )}

      <h1 className="mt-3 text-2xl font-bold text-gray-900">{mosque.name}</h1>
      <p className="mt-1 text-sm text-gray-500">{mosque.address}</p>
      {mosque.description && <p className="mt-3 text-sm text-gray-700">{mosque.description}</p>}
      {mosque.contact_phone && (
        <p className="mt-2 text-sm text-gray-700">📞 {mosque.contact_phone}</p>
      )}

      <div className="mt-6 rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          Prayer Times
        </h2>
        <dl className="mt-3 divide-y divide-gray-100">
          {PRAYER_ORDER.map((name) => (
            <div key={name} className="flex items-center justify-between py-2">
              <dt className="text-sm font-medium text-gray-700">
                {name === 'Jumuah' ? "Jumu'ah" : name}
              </dt>
              <dd className="text-sm text-gray-900">
                {mosque.prayer_times[name] || <span className="text-gray-400">Not set</span>}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-gray-400">
          {formatLastUpdated(mosque.prayer_times_last_updated)}
        </p>
      </div>
    </div>
  );
}
