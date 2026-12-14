import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  DollarSign,
  Eye,
  Package,
  RefreshCw,
  Store,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { OrderDetailModal } from '../components/OrderDetailModal';
import { StatusBadge } from '../components/StatusBadge';
import { adminApi } from '../services/api';
import type {
  AdminDashboardResponse,
  AdminStatisticsResponse,
  Order,
  OrderStatus,
} from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';
import { ORDER_STATUS_META } from '../utils/orderStatus';

const STATUS_OPTIONS: (OrderStatus | 'ALL')[] = [
  'ALL',
  'PLACED',
  'CONFIRMED',
  'PREPARING',
  'READY_FOR_PICKUP',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
];

export function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(null);
  const [stats, setStats] = useState<AdminStatisticsResponse | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [loading, setLoading] = useState(true);
  const [inspectOrderId, setInspectOrderId] = useState<number | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dashData, statsData, ordersData] = await Promise.all([
        adminApi.dashboard(),
        adminApi.statistics(),
        adminApi.orders({ status: statusFilter }),
      ]);
      setDashboard(dashData);
      setStats(statsData);
      setOrders(ordersData);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (loading && !dashboard) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl border border-zinc-200 bg-white" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-2xl border border-zinc-200 bg-white" />
      </div>
    );
  }

  const statusChartData =
    stats?.status_distribution.map((item) => ({
      ...item,
      color: ORDER_STATUS_META[item.status]?.chartColor || '#71717A',
    })) || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Platform Administration
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Real-time order lifecycle telemetry, restaurant performance, and audit inspection.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 self-start"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Analytics
        </button>
      </div>

      {/* Primary KPI Grid */}
      {dashboard && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-500">Total Orders</span>
              <Package className="h-4 w-4 text-zinc-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900 tabular-nums">
              {dashboard.total_orders}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              {dashboard.active_orders} active right now
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-500">Delivered</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">
              {dashboard.delivered_orders}
            </p>
            <p className="mt-1 text-xs text-zinc-500 tabular-nums">
              {dashboard.completion_rate.toFixed(1)}% completion rate
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-500">Cancelled</span>
              <XCircle className="h-4 w-4 text-rose-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-rose-700 tabular-nums">
              {dashboard.cancelled_orders}
            </p>
            <p className="mt-1 text-xs text-zinc-500 tabular-nums">
              {stats ? `${stats.cancellation_rate.toFixed(1)}% cancellation rate` : '—'}
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-500">Gross Revenue</span>
              <DollarSign className="h-4 w-4 text-orange-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900 tabular-nums">
              {formatCurrency(dashboard.gross_revenue)}
            </p>
            <p className="mt-1 text-xs text-zinc-500 tabular-nums">
              Avg {formatCurrency(dashboard.average_order_value)} / order
            </p>
          </div>
        </div>
      )}

      {/* Secondary Entity Counts */}
      {dashboard && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-5 py-3.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs text-zinc-500">Active Workflow Orders</p>
              <p className="text-base font-bold text-zinc-900 tabular-nums">
                {dashboard.active_orders}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-5 py-3.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs text-zinc-500">Registered Customers</p>
              <p className="text-base font-bold text-zinc-900 tabular-nums">
                {dashboard.total_customers}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-5 py-3.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
              <Store className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs text-zinc-500">Partner Restaurants</p>
              <p className="text-base font-bold text-zinc-900 tabular-nums">
                {dashboard.total_restaurants}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs">
          <h2 className="text-base font-semibold text-zinc-900 mb-1">
            Order Distribution by Status
          </h2>
          <p className="text-xs text-zinc-500 mb-4">
            Live count across all workflow states
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChartData} margin={{ top: 8, right: 12, left: -16, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F4F4F5" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#71717A' }}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  height={48}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#71717A' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E4E4E7',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {statusChartData.map((entry) => (
                    <Cell key={entry.status} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs">
          <h2 className="text-base font-semibold text-zinc-900 mb-1">
            Daily Order Volume
          </h2>
          <p className="text-xs text-zinc-500 mb-4">
            Total orders vs delivered over recent days
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={stats?.daily_metrics || []}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F4F4F5" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#71717A' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#71717A' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E4E4E7',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="orders"
                  name="Total Orders"
                  stroke="#EA580C"
                  fill="#FFEDD5"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="delivered"
                  name="Delivered"
                  stroke="#059669"
                  fill="#D1FAE5"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Restaurant Performance */}
      {stats && stats.restaurant_performance.length > 0 && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs">
          <h2 className="text-base font-semibold text-zinc-900 mb-4">
            Restaurant Performance
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  <th className="pb-3">Restaurant</th>
                  <th className="pb-3 text-right">Total Orders</th>
                  <th className="pb-3 text-right">Delivered</th>
                  <th className="pb-3 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {stats.restaurant_performance.map((rp) => (
                  <tr key={rp.restaurant_id} className="hover:bg-zinc-50/70">
                    <td className="py-3 font-medium text-zinc-900">{rp.restaurant_name}</td>
                    <td className="py-3 text-right tabular-nums text-zinc-700">
                      {rp.order_count}
                    </td>
                    <td className="py-3 text-right tabular-nums text-emerald-700 font-medium">
                      {rp.delivered_count}
                    </td>
                    <td className="py-3 text-right tabular-nums font-semibold text-zinc-900">
                      {formatCurrency(rp.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Platform Orders Inspector */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">
              Platform Order Audit Log
            </h2>
            <p className="text-xs text-zinc-500">
              Inspect any order and its complete state-machine transition history.
            </p>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as OrderStatus | 'ALL')}
            aria-label="Filter orders by status"
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 focus:border-orange-500 focus:outline-none"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'ALL' ? 'All Statuses' : ORDER_STATUS_META[opt].label}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <th className="pb-3">Order #</th>
                <th className="pb-3">Customer</th>
                <th className="pb-3">Restaurant</th>
                <th className="pb-3">Status</th>
                <th className="pb-3 text-right">Total</th>
                <th className="pb-3">Placed</th>
                <th className="pb-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-zinc-50/70">
                  <td className="py-3 font-semibold text-zinc-900 tabular-nums">
                    {order.order_number}
                  </td>
                  <td className="py-3 text-zinc-700">
                    {order.customer?.full_name || `#${order.customer_id}`}
                  </td>
                  <td className="py-3 text-zinc-700">
                    {order.restaurant?.name || `#${order.restaurant_id}`}
                  </td>
                  <td className="py-3">
                    <StatusBadge status={order.status} size="sm" />
                  </td>
                  <td className="py-3 text-right font-semibold text-zinc-900 tabular-nums">
                    {formatCurrency(order.total_amount)}
                  </td>
                  <td className="py-3 text-xs text-zinc-500 tabular-nums">
                    {formatDateTime(order.created_at)}
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setInspectOrderId(order.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      History
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <OrderDetailModal
        orderId={inspectOrderId}
        onClose={() => setInspectOrderId(null)}
      />
    </div>
  );
}

