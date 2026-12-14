import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  MapPin,
  RefreshCw,
  Store,
  XCircle,
} from 'lucide-react';
import { OrderTimeline } from '../components/OrderTimeline';
import { OrderWorkflowTracker } from '../components/OrderWorkflowTracker';
import { StatusBadge } from '../components/StatusBadge';
import { ApiError, ordersApi } from '../services/api';
import type { OrderDetail } from '../types';
import { formatCurrency, formatDateTime, formatTimeOnly } from '../utils/format';

export function CustomerOrderTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCancelBox, setShowCancelBox] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchOrder = useCallback(async (silent = false) => {
    if (!id) return;
    if (!silent) setLoading(true);
    try {
      const data = await ordersApi.get(Number(id));
      setOrder(data);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to load order tracking details.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchOrder();
  }, [fetchOrder]);

  // Poll every 4 seconds while order is active
  useEffect(() => {
    if (!order || order.is_terminal) return;
    const timer = window.setInterval(() => {
      void fetchOrder(true);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [order, fetchOrder]);

  const handleCancelOrder = async () => {
    if (!order) return;
    setActionError(null);
    setIsCancelling(true);
    try {
      const updated = await ordersApi.cancel(order.id, {
        reason: cancelReason.trim() || 'Cancelled by customer',
        expected_version: order.version,
      });
      setOrder(updated);
      setShowCancelBox(false);
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError(err.message);
        void fetchOrder(true);
      } else {
        setActionError('Could not cancel order.');
      }
    } finally {
      setIsCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl bg-white border border-zinc-200" />
        <div className="h-96 animate-pulse rounded-2xl bg-white border border-zinc-200" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="space-y-4">
        <Link
          to="/customer/orders"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to my orders
        </Link>
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
          {error || 'Order not found.'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/customer/orders"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to my orders
        </Link>

        <div className="flex items-center gap-2">
          {!order.is_terminal && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live updates active
            </span>
          )}
          <button
            type="button"
            onClick={() => void fetchOrder(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sync
          </button>
        </div>
      </div>

      {/* Header Card */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-xl font-bold tracking-tight text-zinc-900 tabular-nums">
                {order.order_number}
              </h1>
              <StatusBadge status={order.status} />
            </div>
            <p className="mt-1.5 text-xs text-zinc-500 tabular-nums">
              Placed on {formatDateTime(order.created_at)}
              {order.estimated_delivery_at && !order.is_terminal && (
                <> • Estimated arrival by {formatTimeOnly(order.estimated_delivery_at)}</>
              )}
            </p>
          </div>

          {order.can_cancel && (
            <button
              type="button"
              onClick={() => setShowCancelBox((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 self-start"
            >
              <XCircle className="h-4 w-4" />
              Cancel Order
            </button>
          )}
        </div>

        {showCancelBox && order.can_cancel && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/60 p-4 space-y-3">
            <div className="flex items-start gap-2 text-xs text-rose-800">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <p>
                Cancellation is only permitted before the kitchen starts preparing your order.
              </p>
            </div>
            <input
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Optional reason for cancelling..."
              className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-rose-400 focus:outline-none"
            />
            {actionError && <p className="text-xs font-medium text-rose-700">{actionError}</p>}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isCancelling}
                onClick={handleCancelOrder}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {isCancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
              <button
                type="button"
                onClick={() => setShowCancelBox(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-white"
              >
                Keep Order
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Workflow Progress Tracker */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-zinc-900 mb-5">
              Order Progress
            </h2>
            <OrderWorkflowTracker
              currentStatus={order.status}
              history={order.status_history}
              cancellationReason={order.cancellation_reason}
            />
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-zinc-900 mb-4">
              Complete Status Audit History
            </h2>
            <OrderTimeline history={order.status_history} />
          </div>
        </div>

        {/* Right: Restaurant, Delivery & Receipt */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs space-y-4">
            <h2 className="text-base font-semibold text-zinc-900">Delivery Details</h2>

            <div className="flex items-start gap-3">
              <Store className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-zinc-900">
                  {order.restaurant?.name || `Restaurant #${order.restaurant_id}`}
                </p>
                {order.restaurant?.address && (
                  <p className="text-xs text-zinc-500">{order.restaurant.address}</p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 text-zinc-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-medium text-zinc-500">Delivering to</p>
                <p className="text-sm text-zinc-800">{order.delivery_address}</p>
              </div>
            </div>

            {order.estimated_delivery_at && (
              <div className="flex items-start gap-3">
                <Clock className="h-4 w-4 text-zinc-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-medium text-zinc-500">Estimated Delivery</p>
                  <p className="text-sm text-zinc-800 tabular-nums">
                    {formatDateTime(order.estimated_delivery_at)}
                  </p>
                </div>
              </div>
            )}

            {order.customer_notes && (
              <div className="rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-600">
                <span className="font-semibold text-zinc-800">Note:</span> {order.customer_notes}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-zinc-900 mb-4">Order Summary</h2>
            <div className="divide-y divide-zinc-100">
              {order.items.map((item) => (
                <div key={item.id} className="flex justify-between py-2.5 text-sm">
                  <div className="text-zinc-800">
                    <span className="font-semibold text-zinc-900">{item.quantity}×</span>{' '}
                    {item.item_name_snapshot}
                  </div>
                  <span className="font-medium text-zinc-900 tabular-nums">
                    {formatCurrency(item.line_total)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 border-t border-zinc-200 pt-4 space-y-2 text-xs">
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
              <div className="flex justify-between border-t border-zinc-200 pt-2.5 text-sm font-bold text-zinc-900">
                <span>Total Paid (Demo)</span>
                <span className="tabular-nums">{formatCurrency(order.total_amount)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

