import { useEffect, useState, useCallback } from 'react';
import { api } from '../api/client.js';
import MosqueCard from '../components/MosqueCard.jsx';

// Visitor flow (Section 5.1): try browser geolocation first; a manual
// locality/pincode text search is always available as a fallback, since
// many users deny location permission or want to browse a different area
// (e.g. a parent's or in-law's neighborhood).
export default function Home() {
  const [coords, setCoords] = useState(null);
  const [locationState, setLocationState] = useState('prompting'); // prompting | granted | denied
  const [query, setQuery] = useState('');
  const [mosques, setMosques] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchMosques = useCallback(async (params) => {
    setLoading(true);
    setError(null);
    try {
      const { mosques: results } = await api.listMosques(params);
      setMosques(results);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationState('denied');
      fetchMosques({});
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationState('granted');
        fetchMosques({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setLocationState('denied');
        fetchMosques({});
      },
      { timeout: 8000 }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSearch(e) {
    e.preventDefault();
    const params = { q: query };
    if (coords) {
      params.lat = coords.lat;
      params.lng = coords.lng;
    }
    fetchMosques(params);
  }

  return (
    <div>
      <h1 className="text-xl font-bold text-gray-900">Find a mosque near you</h1>
      <p className="mt-1 text-sm text-gray-500">
        Prayer times set directly by each mosque — not a generic calculation.
      </p>

      <form onSubmit={handleSearch} className="mt-4 flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by area, locality or pincode…"
          className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          Search
        </button>
      </form>

      {locationState === 'denied' && (
        <p className="mt-2 text-xs text-gray-500">
          Location unavailable — showing all mosques. Use search to find one near a specific area.
        </p>
      )}

      <div className="mt-6 space-y-3">
        {loading && <p className="text-sm text-gray-500">Loading mosques…</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!loading && !error && mosques.length === 0 && (
          <p className="text-sm text-gray-500">No mosques found. Try a different search.</p>
        )}
        {mosques.map((m) => (
          <MosqueCard key={m.id} mosque={m} />
        ))}
      </div>
    </div>
  );
}
