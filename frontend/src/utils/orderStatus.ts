import type { OrderStatus } from '../types';

export const WORKFLOW_STEPS: OrderStatus[] = [
  'PLACED',
  'CONFIRMED',
  'PREPARING',
  'READY_FOR_PICKUP',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

export interface StatusMeta {
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
  borderAccentClass: string;
  chartColor: string;
  actionLabel: string;
  description: string;
}

export const ORDER_STATUS_META: Record<OrderStatus, StatusMeta> = {
  PLACED: {
    label: 'Order Placed',
    shortLabel: 'Placed',
    badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
    dotClass: 'bg-sky-500',
    borderAccentClass: 'border-l-sky-500',
    chartColor: '#0284C7',
    actionLabel: 'Place Order',
    description: 'Waiting for restaurant confirmation',
  },
  CONFIRMED: {
    label: 'Order Confirmed',
    shortLabel: 'Confirmed',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200',
    dotClass: 'bg-indigo-500',
    borderAccentClass: 'border-l-indigo-500',
    chartColor: '#4F46E5',
    actionLabel: 'Confirm Order',
    description: 'Restaurant accepted your order',
  },
  PREPARING: {
    label: 'Preparing',
    shortLabel: 'Preparing',
    badgeClass: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200',
    dotClass: 'bg-amber-500',
    borderAccentClass: 'border-l-amber-500',
    chartColor: '#D97706',
    actionLabel: 'Start Preparing',
    description: 'Kitchen is actively cooking your meal',
  },
  READY_FOR_PICKUP: {
    label: 'Ready for Pickup',
    shortLabel: 'Ready',
    badgeClass: 'bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200',
    dotClass: 'bg-violet-500',
    borderAccentClass: 'border-l-violet-500',
    chartColor: '#7C3AED',
    actionLabel: 'Mark Ready for Pickup',
    description: 'Packed and awaiting courier pickup',
  },
  PICKED_UP: {
    label: 'Picked Up',
    shortLabel: 'Picked Up',
    badgeClass: 'bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-200',
    dotClass: 'bg-teal-500',
    borderAccentClass: 'border-l-teal-500',
    chartColor: '#0D9488',
    actionLabel: 'Mark Picked Up',
    description: 'Courier collected order from restaurant',
  },
  OUT_FOR_DELIVERY: {
    label: 'Out for Delivery',
    shortLabel: 'On the Way',
    badgeClass: 'bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-200',
    dotClass: 'bg-orange-500',
    borderAccentClass: 'border-l-orange-500',
    chartColor: '#EA580C',
    actionLabel: 'Out for Delivery',
    description: 'Courier is heading to your address',
  },
  DELIVERED: {
    label: 'Delivered',
    shortLabel: 'Delivered',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    dotClass: 'bg-emerald-500',
    borderAccentClass: 'border-l-emerald-500',
    chartColor: '#059669',
    actionLabel: 'Mark Delivered',
    description: 'Order completed and handed off',
  },
  CANCELLED: {
    label: 'Cancelled',
    shortLabel: 'Cancelled',
    badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
    dotClass: 'bg-rose-500',
    borderAccentClass: 'border-l-rose-500',
    chartColor: '#E11D48',
    actionLabel: 'Cancel Order',
    description: 'Order was cancelled before preparation',
  },
};

