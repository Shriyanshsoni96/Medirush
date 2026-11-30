import { useState } from 'react';
import { Briefcase, Home, MapPin } from 'lucide-react';
import { addressApi } from '../../api/index.js';
import { errorMessage, fieldErrors } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Alert, Button, Field } from '../ui/index.jsx';

const LABELS = [
  ['Home', Home],
  ['Work', Briefcase],
  ['Other', MapPin],
];

const empty = (user) => ({
  label: 'Home',
  fullName: user?.name ?? '',
  phone: user?.phone ?? '',
  line1: '',
  line2: '',
  landmark: '',
  city: 'Indore',
  state: 'Madhya Pradesh',
  pincode: '',
  isDefault: false,
});

/** Create or edit an address. Calls onSaved(address) with the server response. */
export function AddressForm({ initial, onSaved, onCancel, submitLabel = 'Save address' }) {
  const { user } = useAuth();
  const [form, setForm] = useState(() => ({ ...empty(user), ...initial }));
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : ['phone', 'pincode'].includes(k) ? e.target.value.replace(/\D/g, '') : e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError('');
    const body = Object.fromEntries(Object.entries(form).filter(([k, v]) => v !== '' && !['id', 'isServiceable'].includes(k)));
    try {
      const saved = initial?.id ? await addressApi.update(initial.id, body) : await addressApi.create(body);
      onSaved(saved);
    } catch (err) {
      const fe = fieldErrors(err);
      setErrors(fe);
      if (!Object.keys(fe).length) setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {error && <Alert tone="error">{error}</Alert>}
      <div>
        <span className="label">Save as</span>
        <div className="flex gap-2">
          {LABELS.map(([l, Icon]) => (
            <button
              type="button"
              key={l}
              onClick={() => setForm((f) => ({ ...f, label: l }))}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium ${form.label === l ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-ink-300 text-ink-700'}`}
            >
              <Icon className="size-4" /> {l}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" name="fullName" value={form.fullName} onChange={set('fullName')} error={errors.fullName} />
        <Field label="Mobile number" name="phone" inputMode="numeric" maxLength={10} value={form.phone} onChange={set('phone')} error={errors.phone} />
      </div>
      <Field label="Flat / house no., building" name="line1" value={form.line1} onChange={set('line1')} error={errors.line1} />
      <Field label="Area, street (optional)" name="line2" value={form.line2} onChange={set('line2')} error={errors.line2} />
      <Field label="Landmark (optional)" name="landmark" value={form.landmark} onChange={set('landmark')} error={errors.landmark} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Pincode" name="pincode" inputMode="numeric" maxLength={6} value={form.pincode} onChange={set('pincode')} error={errors.pincode} />
        <Field label="City" name="city" value={form.city} onChange={set('city')} error={errors.city} />
        <Field label="State" name="state" value={form.state} onChange={set('state')} error={errors.state} />
      </div>
      {!initial?.isDefault && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-brand-600" checked={form.isDefault} onChange={set('isDefault')} />
          Make this my default address
        </label>
      )}
      <div className="flex gap-3 pt-2">
        <Button type="submit" loading={busy}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
