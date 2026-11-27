import { forwardRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Loader2, Minus, PackageOpen, Plus, X } from 'lucide-react';
import { formatINR } from '../../utils/format.js';

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */

const VARIANTS = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 shadow-sm disabled:bg-brand-300',
  secondary: 'bg-white text-ink-900 border border-ink-300 hover:bg-ink-50 disabled:text-ink-500',
  soft: 'bg-brand-50 text-brand-700 hover:bg-brand-100 disabled:opacity-60',
  ghost: 'text-ink-700 hover:bg-ink-100 disabled:opacity-50',
  danger: 'bg-white text-red-600 border border-red-200 hover:bg-red-50 disabled:opacity-50',
};
const SIZES = {
  sm: 'h-9 px-3 text-sm gap-1.5 rounded-lg',
  md: 'h-11 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-6 text-base gap-2 rounded-xl',
};

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading = false, disabled, className = '', children, to, icon: Icon, block, ...rest },
  ref
) {
  const cls = `inline-flex items-center justify-center whitespace-nowrap font-semibold transition-colors disabled:cursor-not-allowed ${VARIANTS[variant]} ${SIZES[size]} ${block ? 'w-full' : ''} ${className}`;
  const content = (
    <>
      {loading ? <Loader2 className="size-4 animate-spin" /> : Icon ? <Icon className="size-4" /> : null}
      {children}
    </>
  );
  if (to) {
    return (
      <Link ref={ref} to={to} className={cls} {...rest}>
        {content}
      </Link>
    );
  }
  return (
    <button ref={ref} className={cls} disabled={disabled || loading} {...rest}>
      {content}
    </button>
  );
});

/* ------------------------------------------------------------------ */
/* Form fields                                                         */
/* ------------------------------------------------------------------ */

export const Field = forwardRef(function Field({ label, error, hint, className = '', id, as = 'input', children, ...rest }, ref) {
  const inputId = id ?? rest.name;
  const Tag = as;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="label">
          {label}
        </label>
      )}
      <Tag
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={`input ${error ? 'input-error' : ''}`}
        {...rest}
      >
        {children}
      </Tag>
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-ink-500">{hint}</p>
      ) : null}
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* Feedback                                                            */
/* ------------------------------------------------------------------ */

export const Spinner = ({ className = 'size-6' }) => <Loader2 className={`animate-spin text-brand-600 ${className}`} />;

export const PageLoader = ({ label = 'Loading…' }) => (
  <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-sm text-ink-500">
    <Spinner className="size-8" />
    {label}
  </div>
);

export const Skeleton = ({ className = '' }) => (
  <div className={`relative overflow-hidden rounded-xl bg-ink-100 ${className}`}>
    <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-white/60 to-transparent" />
  </div>
);

export function EmptyState({ icon: Icon = PackageOpen, title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Icon className="size-7" />
      </div>
      <h3 className="text-base font-semibold text-ink-900">{title}</h3>
      {message && <p className="max-w-sm text-sm text-ink-500">{message}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
        <AlertTriangle className="size-6" />
      </div>
      <p className="max-w-sm text-sm text-ink-700">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={() => onRetry()}>
          Try again
        </Button>
      )}
    </div>
  );
}

const ALERT_TONES = {
  info: 'bg-brand-50 border-brand-200 text-brand-800',
  warning: 'bg-amber-50 border-amber-200 text-amber-900',
  error: 'bg-red-50 border-red-200 text-red-800',
  neutral: 'bg-ink-50 border-ink-100 text-ink-700',
};
export const Alert = ({ tone = 'info', icon: Icon, title, children, className = '' }) => (
  <div className={`flex gap-3 rounded-xl border px-4 py-3 text-sm ${ALERT_TONES[tone]} ${className}`}>
    {Icon && <Icon className="mt-0.5 size-4 shrink-0" />}
    <div className="min-w-0 flex-1">
      {title && <p className="font-semibold">{title}</p>}
      <div className={title ? 'mt-0.5' : ''}>{children}</div>
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Display                                                             */
/* ------------------------------------------------------------------ */

const BADGE_TONES = {
  green: 'bg-brand-50 text-brand-700 ring-brand-200',
  gray: 'bg-ink-100 text-ink-700 ring-ink-300/60',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  blue: 'bg-sky-50 text-sky-800 ring-sky-200',
};
export const Badge = ({ tone = 'gray', children, className = '' }) => (
  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${BADGE_TONES[tone]} ${className}`}>
    {children}
  </span>
);

/** Selling price with struck-through MRP and % off. */
export function Price({ price, mrp, size = 'md' }) {
  const off = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  const big = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-sm' : 'text-base';
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={`font-bold text-ink-900 ${big}`}>{formatINR(price)}</span>
      {off > 0 && (
        <>
          <span className="text-xs text-ink-500 line-through">MRP {formatINR(mrp)}</span>
          <span className="text-xs font-semibold text-brand-700">{off}% off</span>
        </>
      )}
    </div>
  );
}

export function QuantityStepper({ value, onChange, max = 10, size = 'md', disabled }) {
  const h = size === 'sm' ? 'h-8' : 'h-10';
  return (
    <div className={`inline-flex items-center overflow-hidden rounded-xl border border-brand-600 bg-white ${h}`}>
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={disabled}
        aria-label="Decrease quantity"
        className="flex h-full w-9 items-center justify-center text-brand-700 hover:bg-brand-50 disabled:opacity-40"
      >
        <Minus className="size-4" />
      </button>
      <span className="min-w-8 text-center text-sm font-semibold tabular-nums text-ink-900" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={disabled || value >= max}
        aria-label="Increase quantity"
        className="flex h-full w-9 items-center justify-center text-brand-700 hover:bg-brand-50 disabled:opacity-40"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

export function PageHeader({ title, subtitle, action, back }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        {back}
        <h1 className="text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  const width = size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg';
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-ink-900/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className={`relative flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-lift sm:rounded-3xl ${width}`}>
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-ink-100 px-5 py-4">{footer}</div>}
      </div>
    </div>
  );
}
