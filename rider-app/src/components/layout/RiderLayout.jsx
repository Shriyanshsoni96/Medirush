import { useState } from 'react';
import { Navigate, NavLink, Outlet, ScrollRestoration } from 'react-router-dom';
import { History, Home, IndianRupee, User } from 'lucide-react';
import { riderApi } from '../../api/index.js';
import { errorMessage } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { ApprovalGate } from '../../pages/AuthPages.jsx';
import { PageLoader } from '../ui/index.jsx';
import { Logo } from './Logo.jsx';

const TABS = [
  ['/', 'Home', Home],
  ['/history', 'History', History],
  ['/earnings', 'Earnings', IndianRupee],
  ['/profile', 'Profile', User],
];

export function OnlineSwitch() {
  const { rider, setRider } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const online = rider?.isOnline;

  const toggle = async () => {
    setBusy(true);
    try {
      const r = await riderApi.setAvailability(!online);
      setRider(r);
      toast.success(r.isOnline ? 'You’re online — new delivery requests will appear.' : 'You’re offline.');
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
      className={`flex h-11 items-center gap-2.5 rounded-full pl-1.5 pr-4 text-sm font-bold transition ${online ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-700'}`}
    >
      <span className={`flex size-8 items-center justify-center rounded-full ${online ? 'bg-white/20' : 'bg-white'}`}>
        <span className={`size-3 rounded-full ${online ? 'animate-pulse bg-white' : 'bg-ink-300'}`} />
      </span>
      {online ? 'Online' : 'Go online'}
    </button>
  );
}

/** Mobile-first shell: top bar with the online switch, content, fixed bottom tab bar. */
export function RiderLayout() {
  const { isAuthenticated, isChecking, isApproved } = useAuth();
  if (isChecking) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isApproved) return <ApprovalGate />;

  return (
    <div className="min-h-screen bg-ink-50">
      <header className="sticky top-0 z-30 border-b border-ink-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-lg items-center justify-between px-4">
          <Logo />
          <OnlineSwitch />
        </div>
      </header>
      <main className="mx-auto max-w-lg px-4 pb-28 pt-4">
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-100 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-lg grid-cols-4">
          {TABS.map(([to, label, Icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => `flex flex-col items-center gap-1 py-2.5 text-xs font-semibold ${isActive ? 'text-brand-700' : 'text-ink-500'}`}
            >
              {({ isActive }) => (
                <>
                  <span className={`flex h-8 w-14 items-center justify-center rounded-full ${isActive ? 'bg-brand-50' : ''}`}>
                    <Icon className="size-5" />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
      <ScrollRestoration />
    </div>
  );
}
