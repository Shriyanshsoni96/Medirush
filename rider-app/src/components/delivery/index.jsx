import { useRef, useState } from 'react';
import { AlertTriangle, Banknote, Check, FileText, MapPin, Package, Phone, Store, User } from 'lucide-react';
import { deliveryApi } from '../../api/index.js';
import { errorCode, errorMessage } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Alert, Badge, Button, Field, Modal } from '../ui/index.jsx';
import { formatINR, oneLineAddress } from '../../utils/format.js';

/* ----------------------------- Request card ----------------------------- */

export function RequestCard({ request, onAccepted, onHidden }) {
  const toast = useToast();
  const [busy, setBusy] = useState(null);
  const act = async (kind) => {
    setBusy(kind);
    try {
      if (kind === 'accept') {
        const d = await deliveryApi.accept(request.id);
        toast.success('Delivery accepted — head to the pharmacy');
        onAccepted(d);
      } else {
        await deliveryApi.reject(request.id);
        onHidden(request.id);
      }
    } catch (err) {
      toast.error(errorMessage(err));
      onHidden(request.id);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between bg-brand-50 px-4 py-2.5">
        <span className="text-sm font-bold text-brand-800">Earn {formatINR(request.riderFee)}</span>
        <span className="text-xs text-brand-800">{request.orderNumber}</span>
      </div>
      <div className="space-y-3 p-4">
        <Leg icon={Store} label="Pickup" title={request.pickup.pharmacyName} text={oneLineAddress(request.pickup.address)} />
        <Leg icon={MapPin} label="Drop" title={request.drop.area || 'Customer'} text={`Pincode ${request.drop.pincode}`} />
        <div className="flex flex-wrap gap-2">
          <Badge tone="gray"><Package className="size-3" /> {request.itemCount} item(s)</Badge>
          {request.collectCash ? <Badge tone="amber"><Banknote className="size-3" /> Collect {formatINR(request.codAmount)}</Badge> : <Badge tone="green">Prepaid</Badge>}
          {request.requiresPrescription && <Badge tone="blue"><FileText className="size-3" /> Check Rx</Badge>}
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-2 pt-1">
          <Button size="lg" icon={Check} loading={busy === 'accept'} disabled={!!busy} onClick={() => act('accept')}>Accept delivery</Button>
          <Button size="lg" variant="secondary" loading={busy === 'hide'} disabled={!!busy} onClick={() => act('hide')}>Skip</Button>
        </div>
      </div>
    </div>
  );
}

function Leg({ icon: Icon, label, title, text, phone }) {
  return (
    <div className="flex gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-700"><Icon className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">{label}</p>
        <p className="font-semibold text-ink-900">{title}</p>
        <p className="text-sm text-ink-500">{text}</p>
      </div>
      {phone && (
        <a href={`tel:${phone}`} className="flex size-11 shrink-0 items-center justify-center self-center rounded-full bg-brand-50 text-brand-700" aria-label={`Call ${title}`}>
          <Phone className="size-5" />
        </a>
      )}
    </div>
  );
}

/* --------------------------- Active delivery --------------------------- */

const STEPS = [
  ['ACCEPTED', 'Go to pharmacy'],
  ['AT_PHARMACY', 'Collect parcel'],
  ['PICKED_UP', 'Start trip'],
  ['IN_TRANSIT', 'Reach customer'],
  ['ARRIVED', 'Hand over'],
];

function Stepper({ status }) {
  const idx = STEPS.findIndex(([s]) => s === status);
  return (
    <ol className="flex items-center gap-1.5" aria-label="Delivery progress">
      {STEPS.map(([s, label], i) => (
        <li key={s} className="flex-1">
          <div className={`h-1.5 rounded-full ${i < idx ? 'bg-brand-600' : i === idx ? 'bg-brand-400' : 'bg-ink-100'}`} />
          <p className={`mt-1 truncate text-[10px] font-semibold ${i === idx ? 'text-brand-700' : 'text-ink-500'}`}>{label}</p>
        </li>
      ))}
    </ol>
  );
}

/** Instruction shown above the big button for each step. */
const INSTRUCTION = {
  ACCEPTED: 'Ride to the pharmacy. Tap the button when you arrive.',
  AT_PHARMACY: 'Show the order number at the counter and collect the sealed parcel.',
  PICKED_UP: 'Parcel collected. Start the trip to the customer.',
  IN_TRANSIT: 'Ride to the customer. Tap the button when you reach their door.',
  ARRIVED: 'Ask the customer for their 4-digit delivery code.',
};

const FAIL_REASONS = [
  ['CUSTOMER_UNREACHABLE', 'Customer not reachable'],
  ['CUSTOMER_REFUSED', 'Customer refused the order'],
  ['RX_NOT_PRODUCED', 'No valid prescription shown'],
  ['OTHER', 'Other problem'],
];

/**
 * One large numeric field (not four separate boxes): robust to fast typing, paste
 * and OTP auto-fill, and announced as a single "Delivery code" field.
 */
function CodeInput({ value, onChange, disabled }) {
  const ref = useRef(null);
  return (
    <div className="flex justify-center">
      <input
        ref={ref}
        id="delivery-code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={4}
        placeholder="••••"
        disabled={disabled}
        aria-label="4-digit delivery code"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
        className="h-16 w-56 rounded-2xl border-2 border-ink-300 bg-white text-center font-mono text-4xl font-bold tracking-[0.6em] indent-[0.6em] placeholder:text-ink-300 focus:border-brand-600 focus:ring-4 focus:ring-brand-100 focus:outline-none disabled:bg-ink-100"
      />
    </div>
  );
}

function CompleteForm({ delivery, onDone }) {
  const toast = useToast();
  const [code, setCode] = useState('');
  const [rx, setRx] = useState(false);
  const [cash, setCash] = useState(false);
  const [error, setError] = useState('');
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const ready = code.length === 4 && (!delivery.requiresPrescription || rx) && (!delivery.collectCash || cash);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const d = await deliveryApi.complete(delivery.id, { deliveryCode: code, rxVerified: rx || undefined, cashCollected: cash || undefined });
      toast.success(`Delivered! ${formatINR(d.riderFee)} added to your earnings.`);
      onDone(d);
    } catch (err) {
      if (errorCode(err) === 'DELIVERY_CODE_LOCKED') setLocked(true);
      setError(errorMessage(err));
      if (errorCode(err) === 'WRONG_DELIVERY_CODE') setCode('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <CodeInput value={code} onChange={setCode} disabled={locked || busy} />
      {error && <Alert tone="error" icon={AlertTriangle}>{error}</Alert>}
      {delivery.requiresPrescription && (
        <label className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
          <input type="checkbox" aria-label="I have checked the customer’s valid prescription" className="mt-0.5 size-5 accent-brand-600" checked={rx} onChange={(e) => setRx(e.target.checked)} />
          <span><strong>I have checked the customer’s valid prescription.</strong> If they can’t show one, don’t hand over — report a problem instead.</span>
        </label>
      )}
      {delivery.collectCash && (
        <label className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <input type="checkbox" aria-label={`I have collected ${formatINR(delivery.codAmount)} in cash`} className="mt-0.5 size-5 accent-brand-600" checked={cash} onChange={(e) => setCash(e.target.checked)} />
          <span>I have collected <strong>{formatINR(delivery.codAmount)}</strong> in cash.</span>
        </label>
      )}
      <Button block size="lg" className="h-14 text-base" icon={Check} loading={busy} disabled={!ready || locked} onClick={submit}>
        Confirm delivery
      </Button>
    </div>
  );
}

export function ActiveDelivery({ delivery, onChange, onFinished }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [failing, setFailing] = useState(false);
  const [reason, setReason] = useState('CUSTOMER_UNREACHABLE');
  const [note, setNote] = useState('');
  const next = delivery.nextAction;
  const canFail = ['IN_TRANSIT', 'ARRIVED'].includes(delivery.status);
  const afterPickup = ['PICKED_UP', 'IN_TRANSIT', 'ARRIVED'].includes(delivery.status);

  const step = async () => {
    setBusy(true);
    try {
      onChange(await deliveryApi.step(delivery.id, next.action));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const fail = async () => {
    setBusy(true);
    try {
      await deliveryApi.fail(delivery.id, { reason, ...(note ? { note } : {}) });
      toast.info('Delivery marked as failed. Please return the parcel to the pharmacy.');
      setFailing(false);
      onFinished();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="card p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-bold">{delivery.orderNumber}</p>
          <span className="text-sm font-semibold text-brand-700">Earn {formatINR(delivery.riderFee)}</span>
        </div>
        <Stepper status={delivery.status} />
      </div>

      {delivery.collectCash && <Alert tone="warning" icon={Banknote} title={`Collect ${formatINR(delivery.codAmount)} in cash`}>Cash on delivery — collect before handing over.</Alert>}
      {delivery.rxNotice && <Alert tone="info" icon={FileText}>{delivery.rxNotice}</Alert>}

      <div className={`card space-y-4 p-4 ${afterPickup ? 'opacity-70' : ''}`}>
        <Leg icon={Store} label="1 · Pickup" title={delivery.pickup.pharmacyName} text={oneLineAddress(delivery.pickup.address)} phone={delivery.pickup.phone} />
      </div>
      <div className={`card space-y-4 p-4 ${afterPickup ? 'ring-2 ring-brand-500' : ''}`}>
        <Leg icon={User} label="2 · Drop" title={delivery.drop.customerName} text={oneLineAddress(delivery.drop.address)} phone={delivery.drop.phone} />
        <p className="text-xs text-ink-500">{delivery.itemCount} item(s) · sealed parcel from the pharmacy</p>
      </div>

      <div className="card p-4">
        <p className="mb-4 text-center text-sm font-medium text-ink-700">{INSTRUCTION[delivery.status]}</p>
        {delivery.status === 'ARRIVED' ? (
          <CompleteForm delivery={delivery} onDone={onFinished} />
        ) : (
          next && (
            <Button block size="lg" className="h-14 text-base" loading={busy} onClick={step}>
              {next.label}
            </Button>
          )
        )}
      </div>

      {canFail && (
        <button onClick={() => setFailing(true)} className="w-full py-2 text-center text-sm font-semibold text-red-600">
          Report a problem with this delivery
        </button>
      )}

      <Modal
        open={failing}
        onClose={() => setFailing(false)}
        title="Can’t complete this delivery?"
        footer={<Button block variant="danger" loading={busy} disabled={reason === 'OTHER' && note.trim().length < 3} onClick={fail}>Mark delivery as failed</Button>}
      >
        <div className="space-y-2">
          {FAIL_REASONS.map(([v, l]) => (
            <label key={v} className={`flex items-center gap-3 rounded-xl border p-3 text-sm ${reason === v ? 'border-red-300 bg-red-50' : 'border-ink-100'}`}>
              <input type="radio" name="reason" className="size-4 accent-red-600" checked={reason === v} onChange={() => setReason(v)} />
              {l}
            </label>
          ))}
          <Field as="textarea" rows={2} name="note" label={reason === 'OTHER' ? 'What happened?' : 'Note (optional)'} value={note} onChange={(e) => setNote(e.target.value)} />
          <p className="text-xs text-ink-500">You won’t earn for a failed delivery. Take the parcel back to the pharmacy.</p>
        </div>
      </Modal>
    </div>
  );
}
