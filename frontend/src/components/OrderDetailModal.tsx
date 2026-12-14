import { useEffect, useState } from 'react';
import { MapPin, Phone, User as UserIcon, X } from 'lucide-react';
import { ordersApi } from '../services/api';
import type { OrderDetail } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';
import { OrderTimeline } from './OrderTimeline';
import { StatusBadge } from './StatusBadge';

interface OrderDetailModalProps {
  orderId: number | null;
  onClose: () => void;
}

export function OrderDetailModal({ orderId, onClose }: OrderDetailModalProps) {
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) {
      setOrder(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    ordersApi
      .get(orderId)
      .then((data) => {
        if (!cancelled) setOrder(data);
      })
      .catch(() => {
        if (!cancelled) setError('Failed to load order details.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [orderId]);

  if (!orderId) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-zinc-950/40 backdrop-blur-[1px]" onClick={onClose} />

      <div className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">
              {order ? order.order_number : `Order #${orderId}`}
            </h2>
            {order && (
              <p className="text-xs text-zinc-500">
                Placed {formatDateTime(order.created_at)} • v{order.version}
              </p>
            )}
          </div>
          <div className="flex items-center gap-3">
            {order && <StatusBadge status={order.status} />}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {loading && <p className="text-sm text-zinc-500">Loading order details...</p>}
          {error && <p className="text-sm text-rose-600">{error}</p>}

          {order && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Customer
                  </p>
                  <p className="flex items-center gap-1.5 text-sm font-medium text-zinc-900">
                    <UserIcon className="h-3.5 w-3.5 text-zinc-400" />
                    {order.customer?.full_name || `Customer #${order.customer_id}`}
                  </p>
                  {order.customer?.phone && (
                    <p className="flex items-center gap-1.5 text-xs text-zinc-600">
                      <Phone className="h-3.5 w-3.5 text-zinc-400" />
                      {order.customer.phone}
                    </p>
                  )}
                  <p className="flex items-start gap-1.5 text-xs text-zinc-600">
                    <MapPin className="h-3.5 w-3.5 text-zinc-400 shrink-0 mt-0.5" />
                    <span>{order.delivery_address}</span>
                  </p>
                </div>

                <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Restaurant
                  </p>
                  <p className="text-sm font-medium text-zinc-900">
                    {order.restaurant?.name || `Restaurant #${order.restaurant_id}`}
                  </p>
                  {order.restaurant?.cuisine_type && (
                    <p className="text-xs text-zinc-600">{order.restaurant.cuisine_type}</p>
                  )}
                  {order.restaurant?.address && (
                    <p className="text-xs text-zinc-500">{order.restaurant.address}</p>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">
                  Ordered Items
                </h3>
                <div className="rounded-xl border border-zinc-200 divide-y divide-zinc-100">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                      <div>
                        <span className="font-medium text-zinc-900">{item.quantity}×</span>{' '}
                        <span className="text-zinc-800">{item.item_name_snapshot}</span>
                      </div>
                      <span className="font-medium text-zinc-900 tabular-nums">
                        {formatCurrency(item.line_total)}
                      </span>
                    </div>
                  ))}
                  <div className="bg-zinc-50/70 px-4 py-3 space-y-1 text-xs">
                    <div className="flex justify-between text-zinc-600">
                      <span>Subtotal</span>
                      <span className="tabular-nums">{formatCurrency(order.subtotal_amount)}</span>
                    </div>
                    <div className="flex justify-between text-zinc-600">
                      <span>Delivery Fee</span>
                      <span className="tabular-nums">{formatCurrency(order.delivery_fee)}</span>
                    </div>
                    <div className="flex justify-between text-zinc-600">
                      <span>Tax</span>
                      <span className="tabular-nums">{formatCurrency(order.tax_amount)}</span>
                    </div>
                    <div className="flex justify-between pt-1 text-sm font-semibold text-zinc-900">
                      <span>Total</span>
                      <span className="tabular-nums">{formatCurrency(order.total_amount)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">
                  Status Audit History
                </h3>
                <div className="rounded-xl border border-zinc-200 p-4">
                  <OrderTimeline history={order.status_history} />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

