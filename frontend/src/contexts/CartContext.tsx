import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { CartItem, MenuItem, RestaurantSummary } from '../types';

interface CartContextValue {
  restaurant: RestaurantSummary | null;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  estimatedTax: number;
  estimatedTotal: number;
  addItem: (restaurant: RestaurantSummary, item: MenuItem) => void;
  updateQuantity: (menuItemId: number, quantity: number) => void;
  removeItem: (menuItemId: number) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [restaurant, setRestaurant] = useState<RestaurantSummary | null>(null);
  const [items, setItems] = useState<CartItem[]>([]);

  const addItem = useCallback(
    (targetRestaurant: RestaurantSummary, menuItem: MenuItem) => {
      if (!menuItem.is_available) return;

      setItems((prev) => {
        if (restaurant && restaurant.id !== targetRestaurant.id) {
          // Single-restaurant cart: replace when switching restaurants
          setRestaurant(targetRestaurant);
          return [{ menuItem, quantity: 1 }];
        }
        if (!restaurant) {
          setRestaurant(targetRestaurant);
        }
        const existing = prev.find((ci) => ci.menuItem.id === menuItem.id);
        if (existing) {
          return prev.map((ci) =>
            ci.menuItem.id === menuItem.id ? { ...ci, quantity: Math.min(50, ci.quantity + 1) } : ci
          );
        }
        return [...prev, { menuItem, quantity: 1 }];
      });
    },
    [restaurant]
  );

  const updateQuantity = useCallback((menuItemId: number, quantity: number) => {
    setItems((prev) => {
      const next =
        quantity <= 0
          ? prev.filter((ci) => ci.menuItem.id !== menuItemId)
          : prev.map((ci) =>
              ci.menuItem.id === menuItemId ? { ...ci, quantity: Math.min(50, quantity) } : ci
            );
      if (next.length === 0) {
        setRestaurant(null);
      }
      return next;
    });
  }, []);

  const removeItem = useCallback((menuItemId: number) => {
    setItems((prev) => {
      const next = prev.filter((ci) => ci.menuItem.id !== menuItemId);
      if (next.length === 0) {
        setRestaurant(null);
      }
      return next;
    });
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setRestaurant(null);
  }, []);

  const totals = useMemo(() => {
    const itemCount = items.reduce((sum, ci) => sum + ci.quantity, 0);
    const subtotal = items.reduce(
      (sum, ci) => sum + Number(ci.menuItem.price) * ci.quantity,
      0
    );
    const deliveryFee = restaurant && itemCount > 0 ? Number(restaurant.delivery_fee) : 0;
    const estimatedTax = Number((subtotal * 0.08).toFixed(2));
    const estimatedTotal = Number((subtotal + deliveryFee + estimatedTax).toFixed(2));
    return { itemCount, subtotal, deliveryFee, estimatedTax, estimatedTotal };
  }, [items, restaurant]);

  return (
    <CartContext.Provider
      value={{
        restaurant,
        items,
        ...totals,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}

