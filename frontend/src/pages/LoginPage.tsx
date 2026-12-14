import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ChefHat, Flame, Shield, User as UserIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ApiError } from '../services/api';

const DEMO_ACCOUNTS = [
  {
    role: 'Customer',
    name: 'Demo Customer',
    email: 'customer@pulsebite.demo',
    password: 'PulseCustomer@2026',
    icon: UserIcon,
    hint: 'Browse menus, place orders & track live workflow',
  },
  {
    role: 'Restaurant',
    name: 'PulseBite Demo Kitchen',
    email: 'restaurant@pulsebite.demo',
    password: 'PulseRestaurant@2026',
    icon: ChefHat,
    hint: 'Accept incoming orders & advance kitchen stages',
  },
  {
    role: 'Admin',
    name: 'Demo Administrator',
    email: 'admin@pulsebite.demo',
    password: 'PulseAdmin@2026',
    icon: Shield,
    hint: 'Platform KPIs, Recharts analytics & audit logs',
  },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeDemoEmail, setActiveDemoEmail] = useState<string | null>(null);

  const performLogin = async (
    targetEmail: string,
    targetPassword: string,
    isDemo = false
  ) => {
    if (isSubmitting) return;
    setError(null);
    setSuccessMessage(null);
    setIsSubmitting(true);
    if (isDemo) setActiveDemoEmail(targetEmail);

    try {
      const user = await login(targetEmail, targetPassword);
      setSuccessMessage(`Signed in as ${user.full_name} (${user.role}). Redirecting...`);
      if (user.role === 'CUSTOMER') navigate('/customer');
      else if (user.role === 'RESTAURANT') navigate('/restaurant');
      else navigate('/admin');
    } catch (err) {
      if (err instanceof ApiError) {
        if (isDemo && (err.status === 401 || err.status === 404)) {
          setError(
            `${err.message} If demo accounts are missing, run "python -m app.core.seed" in backend/.`
          );
        } else {
          setError(err.message);
        }
      } else {
        setError('Unable to sign in. Please check that the backend server is running.');
      }
    } finally {
      setIsSubmitting(false);
      setActiveDemoEmail(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performLogin(email, password);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="flex items-center justify-center gap-2.5 mb-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-orange-500 shadow-sm">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-zinc-900">PulseBite</h1>
            <p className="text-xs text-zinc-500">Order Workflow Management</p>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm">
          <h2 className="text-lg font-semibold text-zinc-900">Sign in to your workspace</h2>
          <p className="mt-1 text-sm text-zinc-500">
            Access your Customer, Restaurant, or Administrator dashboard.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            {successMessage && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
                {successMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
            >
              <span>{isSubmitting ? 'Signing in...' : 'Sign in'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-zinc-500">
            New to PulseBite?{' '}
            <Link to="/register" className="font-semibold text-orange-600 hover:text-orange-700">
              Create an account
            </Link>
          </p>
        </div>

        <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">
            Quick Demo Sign-In
          </p>
          <div className="space-y-2">
            {DEMO_ACCOUNTS.map((acct) => {
              const Icon = acct.icon;
              return (
                <button
                  key={acct.email}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setEmail(acct.email);
                    setPassword(acct.password);
                    void performLogin(acct.email, acct.password, true);
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-zinc-200 px-3.5 py-2.5 text-left transition hover:border-orange-300 hover:bg-orange-50/40 disabled:opacity-50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900">
                        {acct.role} · <span className="font-normal text-zinc-600">{acct.name}</span>
                      </p>
                      <p className="text-[11px] text-zinc-500 truncate">{acct.hint}</p>
                    </div>
                  </div>
                  <span className="ml-2 shrink-0 text-xs font-semibold text-orange-600">
                    {activeDemoEmail === acct.email ? 'Authenticating...' : 'Enter →'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

