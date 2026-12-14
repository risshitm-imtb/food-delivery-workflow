import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ChefHat,
  Flame,
  LayoutDashboard,
  LogOut,
  Package,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { CartDrawer } from '../components/CartDrawer';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const location = useLocation();
  const [cartOpen, setCartOpen] = useState(false);

  const navLinks =
    user?.role === 'CUSTOMER'
      ? [
          { to: '/customer', label: 'Restaurants', icon: Store },
          { to: '/customer/orders', label: 'My Orders', icon: Package },
        ]
      : user?.role === 'RESTAURANT'
        ? [{ to: '/restaurant', label: 'Kitchen Queue', icon: ChefHat }]
        : [{ to: '/admin', label: 'Platform Analytics', icon: LayoutDashboard }];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6]">
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900 text-orange-500 shadow-xs">
                <Flame className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <span className="text-base font-bold tracking-tight text-zinc-900">
                  PulseBite
                </span>
                <span className="hidden sm:block text-[10px] font-medium uppercase tracking-widest text-zinc-400">
                  Order Workflow
                </span>
              </div>
            </Link>

            <nav className="flex items-center gap-1">
              {navLinks.map(({ to, label, icon: Icon }) => {
                const isActive =
                  location.pathname === to ||
                  (to === '/customer' && location.pathname.startsWith('/customer/restaurants'));
                return (
                  <Link
                    key={to}
                    to={to}
                    className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      isActive
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user?.role === 'CUSTOMER' && (
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="relative inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 shadow-2xs transition hover:border-orange-300 hover:bg-orange-50/50"
              >
                <ShoppingBag className="h-4 w-4 text-orange-600" />
                <span className="hidden sm:inline">Cart</span>
                {itemCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-600 px-1.5 text-[11px] font-semibold text-white tabular-nums">
                    {itemCount}
                  </span>
                )}
              </button>
            )}

            {user && (
              <div className="flex items-center gap-3 border-l border-zinc-200 pl-3">
                <div className="hidden md:block text-right leading-tight">
                  <p className="text-xs font-semibold text-zinc-900">{user.full_name}</p>
                  <p className="text-[11px] font-medium text-zinc-500">
                    {user.role === 'RESTAURANT' && user.restaurant_name
                      ? user.restaurant_name
                      : user.role}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  title="Sign out"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>

      <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} />
    </div>
  );
}

