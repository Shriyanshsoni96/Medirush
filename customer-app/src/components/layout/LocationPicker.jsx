import { useState } from 'react';
import { CheckCircle2, MapPin, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDeliveryLocation } from '../../context/LocationContext.jsx';
import { Badge, Button, Field, Modal } from '../ui/index.jsx';
import { oneLineAddress } from '../../utils/format.js';

/** Choose where to deliver: a saved address (signed in) or just a pincode (guest). */
export function LocationPicker({ open, onClose }) {
  const { isAuthenticated } = useAuth();
  const { addresses, selectedAddress, selectAddress, setPincode, pincode } = useDeliveryLocation();
  const [pin, setPin] = useState(pincode ?? '');
  const [error, setError] = useState('');

  const savePin = (e) => {
    e.preventDefault();
    if (!/^[1-9][0-9]{5}$/.test(pin)) return setError('Enter a valid 6-digit pincode');
    setPincode(pin);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Choose delivery location">
      {isAuthenticated && addresses.length > 0 && (
        <div className="mb-5 space-y-2">
          <p className="text-sm font-medium text-ink-700">Saved addresses</p>
          {addresses.map((a) => {
            const active = selectedAddress?.id === a.id;
            return (
              <button
                key={a.id}
                onClick={() => {
                  selectAddress(a);
                  onClose();
                }}
                className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                  active ? 'border-brand-500 bg-brand-50' : 'border-ink-100 hover:border-ink-300'
                }`}
              >
                <MapPin className={`mt-0.5 size-4 shrink-0 ${active ? 'text-brand-600' : 'text-ink-500'}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{a.label}</span>
                    {a.isDefault && <Badge>Default</Badge>}
                    {a.isServiceable === false && <Badge tone="amber">Not serviceable yet</Badge>}
                  </div>
                  <p className="mt-0.5 truncate text-sm text-ink-500">{oneLineAddress(a)}</p>
                </div>
                {active && <CheckCircle2 className="size-5 text-brand-600" />}
              </button>
            );
          })}
        </div>
      )}

      {isAuthenticated ? (
        <Button variant="soft" icon={Plus} to="/account/addresses?new=1" onClick={onClose} block>
          Add a new address
        </Button>
      ) : (
        <form onSubmit={savePin} className="space-y-3">
          <p className="text-sm text-ink-500">Enter your pincode to see what nearby pharmacies have in stock.</p>
          <Field
            name="pincode"
            label="Pincode"
            inputMode="numeric"
            maxLength={6}
            placeholder="e.g. 411038"
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, ''));
              setError('');
            }}
            error={error}
            autoFocus
          />
          <Button type="submit" block>
            Check availability
          </Button>
        </form>
      )}
    </Modal>
  );
}
