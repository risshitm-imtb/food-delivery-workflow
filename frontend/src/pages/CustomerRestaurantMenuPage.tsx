import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Leaf, MapPin, Minus, Plus, Star } from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { restaurantsApi } from '../services/api';
import type { MenuItem, RestaurantMenuResponse } from '../types';
import { formatCurrency } from '../utils/format';

export function CustomerRestaurantMenuPage() {
  const { id } = useParams<{ id: string }>();
  const { restaurant: cartRestaurant, items: cartItems, addItem, updateQuantity } = useCart();

  const [data, setData] = useState<RestaurantMenuResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    restaurantsApi
      .getMenu(Number(id))
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled) setError('Could not load restaurant menu.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const getCartQuantity = (menuItemId: number) =>
    cartItems.find((ci) => ci.menuItem.id === menuItemId)?.quantity ?? 0;

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-40 animate-pulse rounded-2xl bg-white border border-zinc-200" />
        <div className="h-64 animate-pulse rounded-2xl bg-white border border-zinc-200" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {error || 'Restaurant not found.'}
      </div>
    );
  }

  const { restaurant, categories, items } = data;
  const uncategorized = items.filter((item) => !item.category_id);

  const renderMenuItemCard = (item: MenuItem) => {
    const qty = getCartQuantity(item.id);
    return (
      <div
        key={item.id}
        className={`flex flex-col justify-between rounded-xl border bg-white p-4 transition ${
          item.is_available
            ? 'border-zinc-200 hover:border-zinc-300'
            : 'border-zinc-200/70 bg-zinc-50/70 opacity-70'
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-semibold text-zinc-900">{item.name}</h3>
            <span className="text-sm font-semibold text-zinc-900 tabular-nums shrink-0">
              {formatCurrency(item.price)}
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-2">
            {item.is_vegetarian && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                <Leaf className="h-3 w-3" />
                Vegetarian
              </span>
            )}
            {!item.is_available && (
              <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                Sold out
              </span>
            )}
          </div>

          {item.description && (
            <p className="mt-2 text-xs text-zinc-500 leading-relaxed">{item.description}</p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-end">
          {!item.is_available ? (
            <button
              type="button"
              disabled
              className="rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-400 cursor-not-allowed"
            >
              Unavailable
            </button>
          ) : qty === 0 ? (
            <button
              type="button"
              onClick={() => addItem(restaurant, item)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-orange-600"
            >
              <Plus className="h-3.5 w-3.5" />
              Add to cart
            </button>
          ) : (
            <div className="inline-flex items-center rounded-lg border border-orange-200 bg-orange-50">
              <button
                type="button"
                onClick={() => updateQuantity(item.id, qty - 1)}
                className="p-1.5 text-orange-700 hover:text-orange-900"
                aria-label={`Decrease ${item.name}`}
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="px-2.5 text-xs font-bold text-orange-900 tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() => updateQuantity(item.id, qty + 1)}
                className="p-1.5 text-orange-700 hover:text-orange-900"
                aria-label={`Increase ${item.name}`}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <Link
        to="/customer"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to restaurants
      </Link>

      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-3">
          {restaurant.image_url && (
            <div className="h-48 md:h-auto bg-zinc-100">
              <img
                src={restaurant.image_url}
                alt={restaurant.name}
                className="h-full w-full object-cover"
              />
            </div>
          )}
          <div className="p-6 md:col-span-2 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-orange-700">
                  {restaurant.cuisine_type}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 tabular-nums">
                  <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                  {Number(restaurant.rating).toFixed(1)}
                </span>
              </div>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-900">
                {restaurant.name}
              </h1>
              {restaurant.description && (
                <p className="mt-1.5 text-sm text-zinc-600">{restaurant.description}</p>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-5 border-t border-zinc-100 pt-4 text-xs text-zinc-600">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-zinc-400" />
                Prep ~{restaurant.estimated_prep_minutes} mins
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-zinc-400" />
                {restaurant.address}
              </span>
              <span className="font-semibold text-zinc-900 tabular-nums">
                Delivery fee: {formatCurrency(restaurant.delivery_fee)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {cartRestaurant && cartRestaurant.id !== restaurant.id && cartItems.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Your cart currently has items from <strong>{cartRestaurant.name}</strong>. Adding an item
          here will start a new cart for <strong>{restaurant.name}</strong>.
        </div>
      )}

      <div className="space-y-8">
        {categories.map((category) => (
          <section key={category.id}>
            <h2 className="text-base font-semibold text-zinc-900 mb-3">{category.name}</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {category.items.map(renderMenuItemCard)}
            </div>
          </section>
        ))}

        {uncategorized.length > 0 && (
          <section>
            <h2 className="text-base font-semibold text-zinc-900 mb-3">Menu Items</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {uncategorized.map(renderMenuItemCard)}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

