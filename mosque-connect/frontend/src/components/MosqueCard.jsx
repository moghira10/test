import { Link } from 'react-router-dom';

export default function MosqueCard({ mosque }) {
  return (
    <Link
      to={`/mosques/${mosque.id}`}
      className="block rounded-lg border border-gray-200 bg-white p-4 shadow-sm transition hover:border-brand-500 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-gray-900">{mosque.name}</h3>
          <p className="mt-0.5 text-sm text-gray-500">{mosque.address}</p>
        </div>
        {typeof mosque.distance_km === 'number' && (
          <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">
            {mosque.distance_km} km
          </span>
        )}
      </div>
    </Link>
  );
}
