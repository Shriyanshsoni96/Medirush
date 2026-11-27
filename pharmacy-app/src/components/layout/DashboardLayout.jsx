import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, ScrollRestoration } from 'react-router-dom';
import { BarChart3, Bell, Boxes, ClipboardList, LayoutDashboard, LogOut, Store } from 'lucide-react';
import { notificationApi, pharmacyApi } from '../../api/index.js';
import { errorMessage } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { usePolling } from '../../hooks/usePolling.js';
import { ApprovalGate } from '../../pages/AuthPages.jsx';
import { PageLoader } from '../ui/index.jsx';
import { Logo } from './Logo.jsx';

const NAV = [
  ['/', 'Dashboard', LayoutDashboard],
  ['/orders', 'Orders', ClipboardList],
  ['/inventory', 'Inventory', Boxes],
  ['/sales', 'Sales', BarChart3],
  ['/profile', 'Store profile', Store],
];

/** Big, unmistakable online/offline switch. Going offline hands open offers to other pharmacies. */
export function OnlineToggle() {
  const { pharmacy, setPharmacy } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const online = pharmacy?.isOnline;

  const toggle = async () => {
    setBusy(true);
    try {
      const p = await pharmacyApi.setAvailability(!online);
      setPharmacy(p);
      toast.success(p.isOnline ? 'You are online and can receive orders' : 'You are offline. New orders will go to other pharmacies.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      onClick={toggle}
      disabled={busy}
      role="switch"
      aria-checked={online}
      className={`flex items-center gap-3 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
        online ? 'border-brand-200 bg-brand-50 text-brand-800' : 'border-ink-300 bg-white text-ink-700'
      }`}
    >
      <span className={`relative h-5 w-9 rounded-full transition ${online ? 'bg-brand-600' : 'bg-ink-300'}`}>
        <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${online ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
      {online ? 'Online' : 'Offline'}
    </button>
  );
}

function NotificationBell() {
  const [count, setCount] = useState(0);
  const load = () => notificationApi.unreadCount().then((d) => setCount(d.count)).catch(() => {});
  useEffect(() => {
    load();
  }, []);
  usePolling(load, 20_000);
  return (
    <Link to="/notifications" className="relative rounded-xl p-2.5 text-ink-700 hover:bg-ink-100" aria-label={`Notifications (${count} unread)`}>
      <Bell className="size-5" />
      {count > 0 && (
        <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
          {count > 9 ? '9+' : count}
        </span>
      )}
    </Link>
  );
}

export function DashboardLayout() {
  const { isAuthenticated, isChecking, isApproved, pharmacy, user, logout } = useAuth();
  if (isChecking) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isApproved) return <ApprovalGate />;

  const linkCls = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
      isActive ? 'bg-brand-600 text-white shadow-sm' : 'text-ink-700 hover:bg-ink-100'
    }`;

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="hidden border-r border-ink-100 bg-white lg:flex lg:flex-col">
        <div className="px-5 py-5">
          <Logo />
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {NAV.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} className={linkCls}>
              <Icon className="size-5" /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-ink-100 p-4">
          <p className="truncate text-sm font-semibold">{pharmacy.name}</p>
          <p className="truncate text-xs text-ink-500">{user?.email}</p>
          <button onClick={logout} className="mt-3 flex items-center gap-2 text-sm font-medium text-ink-500 hover:text-red-600">
            <LogOut className="size-4" /> Log out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 border-b border-ink-100 bg-white/90 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <div className="lg:hidden"><Logo /></div>
            <div className="hidden min-w-0 lg:block">
              <p className="truncate text-sm font-semibold">{pharmacy.name}</p>
              <p className="truncate text-xs text-ink-500">Serving {pharmacy.servicePincodes.join(', ')}</p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <OnlineToggle />
              <NotificationBell />
              <button onClick={logout} className="rounded-xl p-2.5 text-ink-500 hover:bg-ink-100 lg:hidden" aria-label="Log out">
                <LogOut className="size-5" />
              </button>
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden">
            {NAV.map(([to, label, Icon]) => (
              <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-brand-600 text-white' : 'text-ink-700'}`}>
                <Icon className="size-4" /> {label}
              </NavLink>
            ))}
          </nav>
        </header>
        {!pharmacy.isOnline && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900 sm:px-6">
            You are offline — customers’ orders won’t be offered to you. Switch to <strong>Online</strong> to start receiving orders.
          </div>
        )}
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </div>
  );
}
