import { useRouteError } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Logo } from '../components/layout/Logo.jsx';

/** Friendly fallback for unexpected render errors (instead of React Router's default screen). */
export function RouteError() {
  const error = useRouteError();
  if (import.meta.env.DEV) console.error(error);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <Logo />
      <span className="mt-6 flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
        <AlertTriangle className="size-7" />
      </span>
      <h1 className="text-xl font-bold">Something went wrong</h1>
      <p className="max-w-sm text-sm text-ink-500">An unexpected error occurred. Please reload the page — your cart is saved.</p>
      <button onClick={() => window.location.reload()} className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
        Reload page
      </button>
    </div>
  );
}
