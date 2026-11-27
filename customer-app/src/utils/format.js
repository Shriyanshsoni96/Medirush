const inrWhole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inrPaise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ₹30 for whole rupees, ₹30.50 when there are paise. */
export const formatINR = (n) => {
  if (n == null || Number.isNaN(n)) return '—';
  return Number.isInteger(Math.round(n * 100) / 100) ? inrWhole.format(n) : inrPaise.format(n);
};

const dateTime = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const dateOnly = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const timeOnly = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });

export const formatDateTime = (d) => (d ? dateTime.format(new Date(d)) : '');
export const formatDate = (d) => (d ? dateOnly.format(new Date(d)) : '');
export const formatTime = (d) => (d ? timeOnly.format(new Date(d)) : '');

export function timeAgo(d) {
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return formatDate(d);
}

export const oneLineAddress = (a) =>
  a ? [a.line1, a.line2, a.landmark, a.city, a.pincode].filter(Boolean).join(', ') : '';

export const PAYMENT_LABEL = { COD: 'Cash on Delivery', ONLINE: 'Online Payment (Demo)', CARD: 'Debit/Credit Card (Demo)' };

export const PAYMENT_STATUS_LABEL = {
  PENDING: 'Pending',
  AUTHORIZED: 'Authorised',
  PAID: 'Paid',
  FAILED: 'Failed',
  VOIDED: 'Not charged',
  REFUNDED: 'Refunded',
};

export const pluralize = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
