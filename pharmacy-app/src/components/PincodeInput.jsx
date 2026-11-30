import { useState } from 'react';
import { X } from 'lucide-react';

/** Chip input for the pincodes a pharmacy (or rider) serves. */
export function PincodeInput({ value, onChange, error, label = 'Service pincodes', hint }) {
  const [draft, setDraft] = useState('');
  const [localError, setLocalError] = useState('');

  const add = () => {
    const pin = draft.trim();
    if (!pin) return;
    if (!/^[1-9][0-9]{5}$/.test(pin)) return setLocalError('Enter a valid 6-digit pincode');
    if (!value.includes(pin)) onChange([...value, pin]);
    setDraft('');
    setLocalError('');
  };

  return (
    <div>
      <label className="label" htmlFor="pincode-draft">{label}</label>
      <div className={`flex flex-wrap items-center gap-2 rounded-xl border bg-white p-2 ${error || localError ? 'border-red-400' : 'border-ink-300'}`}>
        {value.map((p) => (
          <span key={p} className="flex items-center gap-1 rounded-lg bg-brand-50 px-2 py-1 text-sm font-medium text-brand-800">
            {p}
            <button type="button" onClick={() => onChange(value.filter((x) => x !== p))} aria-label={`Remove ${p}`} className="text-brand-700 hover:text-brand-900">
              <X className="size-3.5" />
            </button>
          </span>
        ))}
        <input
          id="pincode-draft"
          inputMode="numeric"
          maxLength={6}
          value={draft}
          placeholder={value.length ? 'Add another' : 'e.g. 452010'}
          onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              add();
            }
          }}
          onBlur={add}
          className="min-w-24 flex-1 border-0 px-1 py-1 text-sm focus:outline-none"
        />
      </div>
      {error || localError ? (
        <p className="mt-1.5 text-xs text-red-600">{error || localError}</p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-ink-500">{hint}</p>
      )}
    </div>
  );
}
