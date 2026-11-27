import { Link } from 'react-router-dom';

export function LogoMark({ className = 'size-9' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#039855" />
      <path d="M13 7h6v6h6v6h-6v6h-6v-6H7v-6h6z" fill="#fff" />
    </svg>
  );
}

export function Logo({ to = '/' }) {
  return (
    <Link to={to} className="flex items-center gap-2" aria-label="MediRush home">
      <LogoMark />
      <span className="text-xl font-extrabold tracking-tight text-ink-900">
        Medi<span className="text-brand-600">Rush</span>
      </span>
    </Link>
  );
}
