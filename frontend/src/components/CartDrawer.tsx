import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X, MapPin, FileText, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { ApiError, ordersApi } from '../services/api';
import { formatCurrency } from '../utils/format';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
  const { user } = useAuth();
  const {
    restaurant,
    items,
    subtotal,
    deliveryFee,
    estimatedTax,
    estimatedTotal,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();
  const navigate = useNavigate();

  const [deliveryAddress, setDeliveryAddress] = useState(
    user?.default_address || '742 Evergreen Terrace, Apt 4B, San Francisco, CA'
  );
  const [customerNotes, setCustomerNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant || items.length === 0) return;

    setError(null);
    setIsSubmitting(true);
    try {
      const order = await ordersApi.create({
        restaurant_id: restaurant.id,
        delivery_address: deliveryAddress.trim(),
        customer_notes: customerNotes.trim() || undefined,
        items: items.map((ci) => ({
          menu_item_id: ci.menuItem.id,
          quantity: ci.quantity,
        })),
      });
      clearCart();
      onClose();
      navigate(`/customer/orders/${order.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to place order. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-zinc-950/40 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-orange-600" />
            <div>
              <h2 className="text-base font-semibold text-zinc-900">Your Order</h2>
              {restaurant && (
                <p className="text-xs text-zinc-500">From {restaurant.name}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-100 text-zinc-400">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-zinc-900">Your cart is empty</h3>
            <p className="mt-1 text-xs text-zinc-500 max-w-xs">
              Browse restaurants and add dishes to start a new order.
            </p>
          </div>
        ) : (
          <form onSubmit={handleCheckout} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
              <div className="divide-y divide-zinc-100">
                {items.map(({ menuItem, quantity }) => (
                  <div key={menuItem.id} className="flex items-start justify-between gap-3 py-3 first:pt-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-zinc-900 truncate">{menuItem.name}</p>
                      <p className="text-xs text-zinc-500 tabular-nums mt-0.5">
                        {formatCurrency(menuItem.price)} each
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-zinc-50">
                        <button
                          type="button"
                          onClick={() => updateQuantity(menuItem.id, quantity - 1)}
                          className="p-1.5 text-zinc-600 hover:text-zinc-900"
                          aria-label={`Decrease ${menuItem.name} quantity`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-2 text-xs font-semibold tabular-nums text-zinc-900">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(menuItem.id, quantity + 1)}
                          className="p-1.5 text-zinc-600 hover:text-zinc-900"
                          aria-label={`Increase ${menuItem.name} quantity`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(menuItem.id)}
                        className="p-1.5 text-zinc-400 hover:text-rose-600"
                        aria-label={`Remove ${menuItem.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 border-t border-zinc-200 pt-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 mb-1.5">
                    <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                    Delivery Address
                  </label>
                  <input
                    type="text"
                    required
                    minLength={5}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Enter street, apt, and city"
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 mb-1.5">
                    <FileText className="h-3.5 w-3.5 text-zinc-400" />
                    Delivery / Kitchen Notes (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={customerNotes}
                    onChange={(e) => setCustomerNotes(e.target.value)}
                    placeholder="Gate code, utensils, extra napkins..."
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {error}
                </div>
              )}
            </div>

            <div className="border-t border-zinc-200 bg-zinc-50 px-6 py-4 space-y-3">
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-medium">{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Delivery fee</span>
                  <span className="tabular-nums font-medium">{formatCurrency(deliveryFee)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Estimated tax (8%)</span>
                  <span className="tabular-nums font-medium">{formatCurrency(estimatedTax)}</span>
                </div>
                <div className="flex justify-between border-t border-zinc-200 pt-2 text-sm font-semibold text-zinc-900">
                  <span>Estimated Total</span>
                  <span className="tabular-nums">{formatCurrency(estimatedTotal)}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>Demo checkout — prices are verified & calculated on the backend.</span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-orange-700 disabled:opacity-50"
              >
                {isSubmitting ? 'Placing Order...' : `Place Order • ${formatCurrency(estimatedTotal)}`}
              </button>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}

