import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OrderWorkflowTracker } from '../components/OrderWorkflowTracker';
import type { OrderStatusHistory } from '../types';

const sampleHistory: OrderStatusHistory[] = [
  {
    id: 1,
    order_id: 10,
    from_status: null,
    to_status: 'PLACED',
    changed_by_user_id: 2,
    changed_by_name: 'Alex Rivera',
    changed_by_role: 'CUSTOMER',
    note: 'Order placed',
    created_at: '2026-12-14T10:00:00Z',
  },
  {
    id: 2,
    order_id: 10,
    from_status: 'PLACED',
    to_status: 'CONFIRMED',
    changed_by_user_id: 4,
    changed_by_name: 'Marco Rossi',
    changed_by_role: 'RESTAURANT',
    note: 'Accepted',
    created_at: '2026-12-14T10:04:00Z',
  },
  {
    id: 3,
    order_id: 10,
    from_status: 'CONFIRMED',
    to_status: 'PREPARING',
    changed_by_user_id: 4,
    changed_by_name: 'Marco Rossi',
    changed_by_role: 'RESTAURANT',
    note: 'Cooking',
    created_at: '2026-12-14T10:09:00Z',
  },
];

describe('OrderWorkflowTracker', () => {
  it('renders all 7 workflow stages for an active order', () => {
    render(<OrderWorkflowTracker currentStatus="PREPARING" history={sampleHistory} />);

    expect(screen.getByText('Order Placed')).toBeInTheDocument();
    expect(screen.getByText('Order Confirmed')).toBeInTheDocument();
    expect(screen.getByText('Preparing')).toBeInTheDocument();
    expect(screen.getByText('Ready for Pickup')).toBeInTheDocument();
    expect(screen.getByText('Picked Up')).toBeInTheDocument();
    expect(screen.getByText('Out for Delivery')).toBeInTheDocument();
    expect(screen.getByText('Delivered')).toBeInTheDocument();
  });

  it('renders cancelled banner with reason when order is cancelled', () => {
    render(
      <OrderWorkflowTracker
        currentStatus="CANCELLED"
        history={[
          {
            ...sampleHistory[0],
            from_status: 'PLACED',
            to_status: 'CANCELLED',
          },
        ]}
        cancellationReason="Customer changed plans"
      />
    );

    expect(screen.getByText('Order Cancelled')).toBeInTheDocument();
    expect(screen.getByText('Customer changed plans')).toBeInTheDocument();
  });
});

