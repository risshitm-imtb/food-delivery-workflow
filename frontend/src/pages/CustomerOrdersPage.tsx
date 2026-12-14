import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Package, RefreshCw } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { ordersApi } from '../services/api';
import type { Order } from '../types';
import { formatCurrency, formatDateTime, formatRelativeTime } from '../utils/format';

export function CustomerOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await ordersApi.list();
      setOrders(data);
      setError(null);
    } catch {
      setError('Unable to load your orders.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    void loadOrders();
    const timer = window.setInterval(() => void loadOrders(true), 6000);
    return () => window.clearInterval(timer);
  }, []);

  const { activeOrders, pastOrders } = useMemo(() => {
    const active: Order[] = [];
    const past: Order[] = [];
    for (const order of orders) {
      if (order.is_terminal) past.push(order);
      else active.push(order);
    }
    return { activeOrders: active, pastOrders: past };
  }, [orders]);

  const renderOrderCard = (order: Order) => (
    <Link
      key={order.id}
      to={`/customer/orders/${order.id}`}
      className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs transition hover:border-orange-300 hover:shadow-sm"
    >
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm font-bold text-zinc-900 tabular-nums">
            {order.order_number}
          </span>
          <StatusBadge status={order.status} size="sm" />
          <span className="text-xs text-zinc-400">
            {formatRelativeTime(order.updated_at)}
          </span>
        </div>

        <p className="text-sm font-medium text-zinc-800">
          {order.restaurant?.name || `Restaurant #${order.restaurant_id}`}
        </p>

        <p className="text-xs text-zinc-500">
          {order.items.map((i) => `${i.quantity}× ${i.item_name_snapshot}`).join(', ')}
        </p>

        <p className="text-xs text-zinc-400 tabular-nums">
          Placed {formatDateTime(order.created_at)}
        </p>
      </div>

      <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2 shrink-0">
        <span className="text-base font-bold text-zinc-900 tabular-nums">
          {formatCurrency(order.total_amount)}
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 group-hover:translate-x-0.5 transition">
          Track order
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">My Orders</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Track active deliveries in real time or review past orders.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadOrders()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl border border-zinc-200 bg-white" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center">
          <Package className="mx-auto h-9 w-9 text-zinc-300" />
          <p className="mt-3 text-sm font-semibold text-zinc-900">No orders yet</p>
          <p className="mt-1 text-xs text-zinc-500">
            Explore our restaurants and place your first order.
          </p>
          <Link
            to="/customer"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700"
          >
            Browse Restaurants
          </Link>
        </div>
      ) : (
        <>
          {activeOrders.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Active Orders ({activeOrders.length})
              </h2>
              <div className="space-y-3">{activeOrders.map(renderOrderCard)}</div>
            </section>
          )}

          {pastOrders.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Previous Orders ({pastOrders.length})
              </h2>
              <div className="space-y-3">{pastOrders.map(renderOrderCard)}</div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

