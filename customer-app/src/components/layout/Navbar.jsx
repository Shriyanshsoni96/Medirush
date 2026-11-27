import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, LogOut, MapPin, Package, ShoppingCart, User, MapPinned } from 'lucide-react';
import { notificationApi } from '../../api/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useDeliveryLocation } from '../../context/LocationContext.jsx';
import { usePolling } from '../../hooks/usePolling.js';
import { Logo } from './Logo.jsx';
import { LocationPicker } from './LocationPicker.jsx';
import { SearchBar } from './SearchBar.jsx';

function LocationChip({ onClick }) {
  const { selectedAddress, pincode } = useDeliveryLocation();
  return (
    <button onClick={onClick} className="flex min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-left hover:bg-ink-100">
      <MapPin className="size-5 shrink-0 text-brand-600" />
      <div className="min-w-0 leading-tight">
        <p className="text-[11px] font-medium uppercase tracking-wide text-ink-500">Deliver to</p>
        <p className="flex items-center gap-1 truncate text-sm font-semibold text-ink-900">
          {selectedAddress ? `${selectedAddress.label} · ${selectedAddress.pincode}` : pincode ?? 'Set location'}
          <ChevronDown className="size-3.5 shrink-0" />
        </p>
      </div>
    </button>
  );
}

function NotificationBell() {
  const [count, setCount] = useState(0);
  const load = () => notificationApi.unreadCount().then((d) => setCount(d.count)).catch(() => {});
  useEffect(() => {
    load();
  }, []);
  usePolling(load, 30_000);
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

function AccountMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const item = 'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-700 hover:bg-ink-50';
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-xl p-1.5 pr-2 hover:bg-ink-100" aria-expanded={open}>
        <span className="flex size-8 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-800">
          {user?.name?.[0]?.toUpperCase()}
        </span>
        <span className="hidden text-sm font-medium lg:inline">{user?.name?.split(' ')[0]}</span>
        <ChevronDown className="hidden size-4 text-ink-500 lg:inline" />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-ink-100 bg-white p-1.5 shadow-lift" onClick={() => setOpen(false)}>
          <div className="border-b border-ink-100 px-3 py-2">
            <p className="truncate text-sm font-semibold">{user?.name}</p>
            <p className="truncate text-xs text-ink-500">{user?.email}</p>
          </div>
          <Link to="/orders" className={item}>
            <Package className="size-4" /> My orders
          </Link>
          <Link to="/account/addresses" className={item}>
            <MapPinned className="size-4" /> Addresses
          </Link>
          <Link to="/account" className={item}>
            <User className="size-4" /> Profile
          </Link>
          <button
            onClick={() => {
              logout();
              navigate('/');
            }}
            className={`${item} w-full text-red-600 hover:bg-red-50`}
          >
            <LogOut className="size-4" /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

export function Navbar() {
  const { isAuthenticated } = useAuth();
  const { count } = useCart();
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/90 backdrop-blur">
      <div className="container-page flex h-16 items-center gap-3">
        <Logo />
        <div className="ml-2 hidden min-w-0 md:block">
          <LocationChip onClick={() => setPickerOpen(true)} />
        </div>
        <SearchBar className="mx-4 hidden flex-1 lg:block" />
        <nav className="ml-auto flex items-center gap-1">
          <NavLink to="/orders" className="hidden rounded-xl px-3 py-2 text-sm font-medium text-ink-700 hover:bg-ink-100 sm:block">
            Orders
          </NavLink>
          {isAuthenticated && <NotificationBell />}
          <Link to="/cart" className="relative rounded-xl p-2.5 text-ink-700 hover:bg-ink-100" aria-label={`Cart (${count} items)`}>
            <ShoppingCart className="size-5" />
            {count > 0 && (
              <span className="absolute right-0.5 top-0.5 flex min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                {count > 99 ? '99+' : count}
              </span>
            )}
          </Link>
          {isAuthenticated ? (
            <AccountMenu />
          ) : (
            <Link to="/login" className="ml-1 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
              Log in
            </Link>
          )}
        </nav>
      </div>
      {/* Mobile: location + search under the bar */}
      <div className="container-page space-y-2 pb-3 lg:hidden">
        <div className="md:hidden">
          <LocationChip onClick={() => setPickerOpen(true)} />
        </div>
        <SearchBar />
      </div>
      <LocationPicker open={pickerOpen} onClose={() => setPickerOpen(false)} />
    </header>
  );
}
