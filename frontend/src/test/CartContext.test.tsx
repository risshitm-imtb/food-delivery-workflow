import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { CartProvider, useCart } from '../contexts/CartContext';
import type { MenuItem, RestaurantSummary } from '../types';

const restA: RestaurantSummary = {
  id: 1,
  name: 'Ember & Hearth',
  cuisine_type: 'Italian',
  address: '418 Valencia St',
  rating: 4.8,
  estimated_prep_minutes: 20,
  delivery_fee: 3.0,
  is_open: true,
};

const restB: RestaurantSummary = {
  id: 2,
  name: 'Kuro Ramen',
  cuisine_type: 'Japanese',
  address: '890 Clement St',
  rating: 4.7,
  estimated_prep_minutes: 18,
  delivery_fee: 3.5,
  is_open: true,
};

const pizza: MenuItem = {
  id: 101,
  restaurant_id: 1,
  name: 'Margherita',
  price: 15.0,
  is_available: true,
  is_vegetarian: true,
};

const soldOut: MenuItem = {
  id: 102,
  restaurant_id: 1,
  name: 'Sold Out Tart',
  price: 9.0,
  is_available: false,
  is_vegetarian: true,
};

const ramen: MenuItem = {
  id: 201,
  restaurant_id: 2,
  name: 'Tonkotsu Ramen',
  price: 18.0,
  is_available: true,
  is_vegetarian: false,
};

const wrapper = ({ children }: { children: ReactNode }) => (
  <CartProvider>{children}</CartProvider>
);

describe('CartContext', () => {
  it('adds available items, updates quantities, and ignores sold-out items', () => {
    const { result } = renderHook(() => useCart(), { wrapper });

    act(() => {
      result.current.addItem(restA, pizza);
      result.current.addItem(restA, pizza);
      result.current.addItem(restA, soldOut);
    });

    expect(result.current.itemCount).toBe(2);
    expect(result.current.subtotal).toBe(30.0);
    expect(result.current.deliveryFee).toBe(3.0);

    act(() => {
      result.current.updateQuantity(pizza.id, 1);
    });
    expect(result.current.itemCount).toBe(1);
    expect(result.current.subtotal).toBe(15.0);
  });

  it('replaces cart cleanly when switching to a different restaurant', () => {
    const { result } = renderHook(() => useCart(), { wrapper });

    act(() => {
      result.current.addItem(restA, pizza);
    });
    expect(result.current.restaurant?.id).toBe(1);

    act(() => {
      result.current.addItem(restB, ramen);
    });
    expect(result.current.restaurant?.id).toBe(2);
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].menuItem.id).toBe(201);
  });
});

