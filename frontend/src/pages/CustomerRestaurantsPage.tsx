import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, MapPin, Search, Star, UtensilsCrossed } from 'lucide-react';
import { restaurantsApi } from '../services/api';
import type { RestaurantSummary } from '../types';
import { formatCurrency } from '../utils/format';

export function CustomerRestaurantsPage() {
  const [restaurants, setRestaurants] = useState<RestaurantSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState('All');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    restaurantsApi
      .list()
      .then((data) => {
        if (!cancelled) setRestaurants(data);
      })
      .catch(() => {
        if (!cancelled) setError('Failed to load restaurants.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const cuisines = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const r of restaurants) {
      set.add(r.cuisine_type);
    }
    return Array.from(set);
  }, [restaurants]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return restaurants.filter((r) => {
      const matchesCuisine = selectedCuisine === 'All' || r.cuisine_type === selectedCuisine;
      const matchesQuery =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.cuisine_type.toLowerCase().includes(q) ||
        (r.description && r.description.toLowerCase().includes(q));
      return matchesCuisine && matchesQuery;
    });
  }, [restaurants, selectedCuisine, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Explore Restaurants
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Select a kitchen to browse its live menu and place a tracked order.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search restaurants or cuisines..."
            className="w-full rounded-xl border border-zinc-200 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 shadow-2xs focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {cuisines.map((cuisine) => (
          <button
            key={cuisine}
            type="button"
            onClick={() => setSelectedCuisine(cuisine)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              selectedCuisine === cuisine
                ? 'bg-zinc-900 text-white'
                : 'border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
            }`}
          >
            {cuisine}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-72 animate-pulse rounded-2xl border border-zinc-200 bg-white"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center">
          <UtensilsCrossed className="mx-auto h-8 w-8 text-zinc-300" />
          <p className="mt-3 text-sm font-semibold text-zinc-900">No restaurants found</p>
          <p className="mt-1 text-xs text-zinc-500">
            Try clearing your search or selecting a different cuisine.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((restaurant) => (
            <Link
              key={restaurant.id}
              to={`/customer/restaurants/${restaurant.id}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md"
            >
              <div className="relative h-44 w-full overflow-hidden bg-zinc-100">
                {restaurant.image_url ? (
                  <img
                    src={restaurant.image_url}
                    alt={restaurant.name}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-zinc-300">
                    <UtensilsCrossed className="h-10 w-10" />
                  </div>
                )}
                <div className="absolute top-3 left-3 flex items-center gap-2">
                  <span className="rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-zinc-800 shadow-xs backdrop-blur-xs">
                    {restaurant.cuisine_type}
                  </span>
                </div>
                <div className="absolute top-3 right-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold shadow-xs ${
                      restaurant.is_open
                        ? 'bg-emerald-600 text-white'
                        : 'bg-zinc-800 text-zinc-200'
                    }`}
                  >
                    {restaurant.is_open ? 'Open' : 'Closed'}
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold text-zinc-900 group-hover:text-orange-600 transition">
                    {restaurant.name}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 tabular-nums shrink-0">
                    <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                    {Number(restaurant.rating).toFixed(1)}
                  </span>
                </div>

                {restaurant.description && (
                  <p className="mt-2 line-clamp-2 text-xs text-zinc-500 leading-relaxed">
                    {restaurant.description}
                  </p>
                )}

                <div className="mt-auto pt-4 flex items-center justify-between border-t border-zinc-100 text-xs text-zinc-600">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-zinc-400" />
                    {restaurant.estimated_prep_minutes}–{restaurant.estimated_prep_minutes + 15} min
                  </span>
                  <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
                    <MapPin className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                    <span className="truncate">{restaurant.address}</span>
                  </span>
                  <span className="font-semibold text-zinc-900 tabular-nums">
                    {formatCurrency(restaurant.delivery_fee)} fee
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

