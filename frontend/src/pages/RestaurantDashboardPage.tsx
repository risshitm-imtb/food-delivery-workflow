import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChefHat,
  Clock,
  Eye,
  MapPin,
  Phone,
  RefreshCw,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import { OrderDetailModal } from '../components/OrderDetailModal';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../contexts/AuthContext';
import { ApiError, ordersApi } from '../services/api';
import type { Order, OrderStatus } from '../types';
import { formatCurrency, formatDateTime, formatRelativeTime } from '../utils/format';
import { ORDER_STATUS_META } from '../utils/orderStatus';

type FilterTab =
  | 'ALL'
  | 'PLACED'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'PICKED_UP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'ALL', label: 'All Orders' },
  { key: 'PLACED', label: 'Incoming' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'PREPARING', label: 'Preparing' },
  { key: 'READY_FOR_PICKUP', label: 'Ready' },
  { key: 'PICKED_UP', label: 'Picked Up' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { key: 'DELIVERED', label: 'Delivered' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

export function RestaurantDashboardPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [inspectOrderId, setInspectOrderId] = useState<number | null>(null);

  const loadOrders = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await ordersApi.list();
      setOrders(data);
    } catch {
      setBannerError('Failed to fetch restaurant orders.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
    const timer = window.setInterval(() => void loadOrders(true), 5000);
    return () => window.clearInterval(timer);
  }, [loadOrders]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { ALL: orders.length };
    for (const o of orders) {
      map[o.status] = (map[o.status] || 0) + 1;
    }
    return map;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (activeTab === 'ALL') return orders;
    return orders.filter((o) => o.status === activeTab);
  }, [orders, activeTab]);

  const handleTransition = async (order: Order, targetStatus: OrderStatus) => {
    setBannerError(null);
    setUpdatingOrderId(order.id);
    try {
      const updated = await ordersApi.updateStatus(order.id, {
        status: targetStatus,
        expected_version: order.version,
        note:
          targetStatus === 'CANCELLED'
            ? 'Rejected/cancelled by restaurant operator.'
            : `Moved to ${ORDER_STATUS_META[targetStatus].label}.`,
      });
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    } catch (err) {
      if (err instanceof ApiError) {
        setBannerError(err.message);
        void loadOrders(true);
      } else {
        setBannerError('Unable to update order status.');
      }
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ChefHat className="h-5 w-5 text-orange-600" />
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
              {user?.restaurant_name || 'Restaurant Operations'}
            </h1>
          </div>
          <p className="mt-1 text-sm text-zinc-500">
            Manage incoming orders and enforce valid kitchen-to-delivery workflow transitions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadOrders()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 self-start"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Queue
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <p className="text-xs font-medium text-zinc-500">Incoming (Placed)</p>
          <p className="mt-1 text-2xl font-bold text-sky-700 tabular-nums">
            {counts.PLACED || 0}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <p className="text-xs font-medium text-zinc-500">In Kitchen</p>
          <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
            {(counts.CONFIRMED || 0) + (counts.PREPARING || 0)}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <p className="text-xs font-medium text-zinc-500">Ready / Courier</p>
          <p className="mt-1 text-2xl font-bold text-orange-600 tabular-nums">
            {(counts.READY_FOR_PICKUP || 0) +
              (counts.PICKED_UP || 0) +
              (counts.OUT_FOR_DELIVERY || 0)}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <p className="text-xs font-medium text-zinc-500">Delivered</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
            {counts.DELIVERED || 0}
          </p>
        </div>
      </div>

      {bannerError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {bannerError}
        </div>
      )}

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => {
          const count = counts[tab.key] || 0;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-zinc-900 text-white'
                  : 'border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                  active ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-2xl border border-zinc-200 bg-white" />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center">
          <p className="text-sm font-semibold text-zinc-900">No orders in this status</p>
          <p className="mt-1 text-xs text-zinc-500">
            Select another filter tab or wait for new customer orders.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            const forwardTargets = order.allowed_next_statuses.filter((s) => s !== 'CANCELLED');
            const canRejectOrCancel = order.allowed_next_statuses.includes('CANCELLED');
            const isBusy = updatingOrderId === order.id;

            return (
              <div
                key={order.id}
                className={`rounded-2xl border border-zinc-200 border-l-4 ${meta.borderAccentClass} bg-white p-5 shadow-2xs transition`}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-3 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-base font-bold text-zinc-900 tabular-nums">
                        {order.order_number}
                      </span>
                      <StatusBadge status={order.status} />
                      <span className="inline-flex items-center gap-1 text-xs text-zinc-400 tabular-nums">
                        <Clock className="h-3.5 w-3.5" />
                        {formatDateTime(order.created_at)} ({formatRelativeTime(order.created_at)})
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs text-zinc-600">
                      <div className="flex items-center gap-1.5">
                        <UserIcon className="h-3.5 w-3.5 text-zinc-400" />
                        <span className="font-medium text-zinc-800">
                          {order.customer?.full_name || `Customer #${order.customer_id}`}
                        </span>
                        {order.customer?.phone && (
                          <span className="inline-flex items-center gap-1 text-zinc-500">
                            · <Phone className="h-3 w-3" /> {order.customer.phone}
                          </span>
                        )}
                      </div>
                      <div className="flex items-start gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-zinc-400 shrink-0 mt-0.5" />
                        <span>{order.delivery_address}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {order.items.map((item) => (
                        <span
                          key={item.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-800"
                        >
                          <span className="font-bold text-zinc-900">{item.quantity}×</span>
                          {item.item_name_snapshot}
                        </span>
                      ))}
                    </div>

                    {order.customer_notes && (
                      <p className="rounded-lg bg-amber-50/70 px-3 py-1.5 text-xs text-amber-900">
                        <span className="font-semibold">Customer note:</span> {order.customer_notes}
                      </p>
                    )}
                  </div>

                  {/* Right Actions Column */}
                  <div className="flex flex-col items-start lg:items-end justify-between gap-3 shrink-0">
                    <div className="text-left lg:text-right">
                      <p className="text-xs text-zinc-500">Order Total</p>
                      <p className="text-lg font-bold text-zinc-900 tabular-nums">
                        {formatCurrency(order.total_amount)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setInspectOrderId(order.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </button>

                      {canRejectOrCancel && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleTransition(order, 'CANCELLED')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {order.status === 'PLACED' ? 'Reject' : 'Cancel'}
                        </button>
                      )}

                      {forwardTargets.map((nextStatus) => (
                        <button
                          key={nextStatus}
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleTransition(order, nextStatus)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-orange-700 disabled:opacity-50"
                        >
                          {isBusy ? 'Updating...' : ORDER_STATUS_META[nextStatus].actionLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <OrderDetailModal
        orderId={inspectOrderId}
        onClose={() => setInspectOrderId(null)}
      />
    </div>
  );
}

