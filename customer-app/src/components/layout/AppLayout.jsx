import { Link, Outlet, ScrollRestoration } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { Navbar } from './Navbar.jsx';
import { LogoMark } from './Logo.jsx';

function Footer() {
  return (
    <footer className="mt-16 border-t border-ink-100 bg-white">
      <div className="container-page grid gap-8 py-10 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2">
            <LogoMark className="size-8" />
            <span className="text-lg font-extrabold">
              Medi<span className="text-brand-600">Rush</span>
            </span>
          </div>
          <p className="mt-3 max-w-md text-sm text-ink-500">
            Medicines and health essentials from licensed local pharmacies near you, delivered to your door.
          </p>
          <p className="mt-4 flex max-w-md items-start gap-2 text-xs text-ink-500">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-600" />
            MediRush is a delivery platform. We do not provide medical advice, diagnosis or treatment. Always read the label
            and consult a doctor or pharmacist about your health.
          </p>
        </div>
        <div className="text-sm">
          <p className="font-semibold text-ink-900">Shop</p>
          <ul className="mt-3 space-y-2 text-ink-500">
            <li><Link to="/search" className="hover:text-brand-700">All medicines</Link></li>
            <li><Link to="/collections" className="hover:text-brand-700">Essentials collections</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="font-semibold text-ink-900">Your account</p>
          <ul className="mt-3 space-y-2 text-ink-500">
            <li><Link to="/orders" className="hover:text-brand-700">Orders & tracking</Link></li>
            <li><Link to="/account/addresses" className="hover:text-brand-700">Addresses</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-ink-100 py-4 text-center text-xs text-ink-500">© {new Date().getFullYear()} MediRush. Demo build.</div>
    </footer>
  );
}

export function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </div>
  );
}
