import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Boxes, Minus, Pencil, Plus, Search } from 'lucide-react';
import { inventoryApi } from '../api/index.js';
import { errorMessage, fieldErrors } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { useDebounce } from '../hooks/useDebounce.js';
import { RxBadge } from '../components/orders/index.jsx';
import { Alert, Badge, Button, EmptyState, ErrorState, Field, Modal, PageHeader, Skeleton } from '../components/ui/index.jsx';
import { formatINR } from '../utils/format.js';

const FILTERS = [
  ['all', 'All items', 'total'],
  ['low', 'Low stock', 'lowStock'],
  ['out', 'Out of stock', 'outOfStock'],
  ['unavailable', 'Marked unavailable', 'unavailable'],
];

function Switch({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${checked ? 'bg-brand-600' : 'bg-ink-300'}`}
    >
      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

function StockCell({ row, onAdjust, busy }) {
  const tone = row.stock === 0 ? 'text-red-600' : row.isLowStock ? 'text-amber-600' : 'text-ink-900';
  return (
    <div className="flex items-center gap-1.5">
      <button onClick={() => onAdjust(-1)} disabled={busy || row.stock === 0} className="rounded-lg border border-ink-300 p-1 hover:bg-ink-50 disabled:opacity-40" aria-label={`Remove one ${row.medicine.name}`}>
        <Minus className="size-3.5" />
      </button>
      <span className={`w-10 text-center font-semibold tabular-nums ${tone}`}>{row.stock}</span>
      <button onClick={() => onAdjust(1)} disabled={busy} className="rounded-lg border border-ink-300 p-1 hover:bg-ink-50 disabled:opacity-40" aria-label={`Add one ${row.medicine.name}`}>
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

function EditModal({ row, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ stock: row.stock, pharmacyPrice: row.pharmacyPrice ?? '', lowStockThreshold: row.lowStockThreshold, receive: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const num = (v) => (v === '' ? undefined : Number(v));

  const save = async () => {
    setBusy(true);
    setErrors({});
    try {
      // "Receive stock" uses an atomic +delta so it never overwrites concurrent order deductions.
      const body = form.receive
        ? { adjustBy: num(form.receive), pharmacyPrice: num(form.pharmacyPrice), lowStockThreshold: num(form.lowStockThreshold) }
        : { stock: num(form.stock), pharmacyPrice: num(form.pharmacyPrice), lowStockThreshold: num(form.lowStockThreshold) };
      onSaved(await inventoryApi.update(row.id, body));
      toast.success(`${row.medicine.name} updated`);
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={row.medicine.name} footer={<Button block loading={busy} onClick={save}>Save changes</Button>}>
      <div className="space-y-4">
        <p className="text-sm text-ink-500">
          Customer price {formatINR(row.medicine.sellingPrice)} (MRP {formatINR(row.medicine.mrp)}) is set by MediRush and can’t be changed here.
        </p>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Receive new stock (+)" name="receive" type="number" min="1" placeholder="e.g. 24" value={form.receive} onChange={(e) => setForm({ ...form, receive: e.target.value })} hint="Adds to current stock" error={errors.adjustBy} />
          <Field label="Or set exact stock" name="stock" type="number" min="0" disabled={Boolean(form.receive)} value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} hint="For stock-takes" error={errors.stock} />
          <Field label="Your cost price (₹)" name="pharmacyPrice" type="number" min="0" step="0.01" value={form.pharmacyPrice} onChange={(e) => setForm({ ...form, pharmacyPrice: e.target.value })} hint="Private — used for your margin reports" error={errors.pharmacyPrice} />
          <Field label="Low-stock alert at" name="lowStockThreshold" type="number" min="0" value={form.lowStockThreshold} onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })} error={errors.lowStockThreshold} />
        </div>
      </div>
    </Modal>
  );
}

function AddModal({ onClose, onAdded }) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const search = useDebounce(q, 300);
  const { data, loading } = useAsync(() => inventoryApi.catalog({ search: search || undefined, limit: 20 }), [search]);
  const [picked, setPicked] = useState(null);
  const [form, setForm] = useState({ stock: '', pharmacyPrice: '' });
  const [busy, setBusy] = useState(false);

  const add = async () => {
    setBusy(true);
    try {
      await inventoryApi.add({
        medicineId: picked.id,
        stock: Number(form.stock || 0),
        ...(form.pharmacyPrice !== '' ? { pharmacyPrice: Number(form.pharmacyPrice) } : {}),
      });
      toast.success(`${picked.name} added to your inventory`);
      onAdded();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={picked ? `Add ${picked.name}` : 'Add medicine from MediRush catalog'}
      footer={picked && <div className="flex gap-2"><Button variant="ghost" onClick={() => setPicked(null)}>Back</Button><Button className="flex-1" loading={busy} disabled={form.stock === ''} onClick={add}>Add to inventory</Button></div>}
    >
      {picked ? (
        <div className="space-y-4">
          <p className="text-sm text-ink-500">{picked.packSize} · customer price {formatINR(picked.sellingPrice)}</p>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Opening stock" name="stock" type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} autoFocus />
            <Field label="Your cost price (₹, optional)" name="pharmacyPrice" type="number" min="0" step="0.01" value={form.pharmacyPrice} onChange={(e) => setForm({ ...form, pharmacyPrice: e.target.value })} />
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-500" />
            <input className="input pl-9" placeholder="Search the master catalog…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus aria-label="Search catalog" />
          </div>
          <p className="text-xs text-ink-500">Can’t find a product? The master catalog is managed by MediRush — contact support to request additions.</p>
          <div className="divide-y divide-ink-100 rounded-xl border border-ink-100">
            {loading && !data ? (
              <p className="p-4 text-sm text-ink-500">Searching…</p>
            ) : (
              (data?.items ?? []).map((m) => (
                <div key={m.id} className="flex items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{m.name} {m.requiresPrescription && <RxBadge />}</p>
                    <p className="text-xs text-ink-500">{m.packSize} · {formatINR(m.sellingPrice)}</p>
                  </div>
                  {m.inInventory ? <Badge tone="green">In inventory</Badge> : <Button size="sm" variant="soft" icon={Plus} onClick={() => setPicked(m)}>Add</Button>}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function InventoryPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.some(([f]) => f === params.get('filter')) ? params.get('filter') : 'all';
  const [q, setQ] = useState('');
  const search = useDebounce(q, 300);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const { data, loading, error, reload, setData } = useAsync(() => inventoryApi.list({ filter, search: search || undefined, page, limit: 25 }), [filter, search, page]);

  useEffect(() => setPage(1), [filter, search]);

  const replaceRow = (row) => setData((d) => ({ ...d, items: d.items.map((r) => (r.id === row.id ? row : r)) }));
  const patch = async (row, body, msg) => {
    setBusyId(row.id);
    try {
      replaceRow(await inventoryApi.update(row.id, body));
      if (msg) toast.success(msg);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Inventory"
        subtitle="Your stock of MediRush catalog medicines. Orders only come to you when you have every item in stock."
        action={<Button icon={Plus} onClick={() => setAdding(true)}>Add medicine</Button>}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {FILTERS.map(([f, label, key]) => (
          <button
            key={f}
            onClick={() => setParams(f === 'all' ? {} : { filter: f })}
            className={`card p-4 text-left transition ${filter === f ? 'border-brand-500 ring-1 ring-brand-500' : 'hover:border-ink-300'}`}
          >
            <p className="text-xs font-medium text-ink-500">{label}</p>
            <p className={`mt-1 text-2xl font-bold tabular-nums ${f === 'out' && data?.summary?.[key] ? 'text-red-600' : f === 'low' && data?.summary?.[key] ? 'text-amber-600' : ''}`}>
              {data?.summary?.[key] ?? '—'}
            </p>
          </button>
        ))}
      </div>

      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-500" />
        <input className="input pl-9" placeholder="Search your inventory…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search inventory" />
      </div>

      <div className="card overflow-x-auto">
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <div className="space-y-2 p-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : data.items.length === 0 ? (
          <EmptyState icon={Boxes} title="No items here" message={filter === 'all' ? 'Add medicines from the MediRush catalog to start receiving orders.' : 'Nothing matches this filter.'} />
        ) : (
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-ink-100 bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
              <tr>
                <th className="px-4 py-3">Medicine</th>
                <th className="px-4 py-3 text-right">Customer price</th>
                <th className="px-4 py-3 text-right">Your cost</th>
                <th className="px-4 py-3 text-right">Margin</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Available</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {data.items.map((row) => (
                <tr key={row.id} className={row.isAvailable ? '' : 'bg-ink-50/70 text-ink-500'}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink-900">{row.medicine.name} {row.medicine.requiresPrescription && <RxBadge />}</p>
                    <p className="text-xs text-ink-500">
                      {row.medicine.packSize}
                      {row.stock === 0 ? <Badge tone="red" className="ml-2">Out of stock</Badge> : row.isLowStock && <Badge tone="amber" className="ml-2">Low (≤{row.lowStockThreshold})</Badge>}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatINR(row.medicine.sellingPrice)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{row.pharmacyPrice != null ? formatINR(row.pharmacyPrice) : <span className="text-ink-300">—</span>}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{row.marginPerUnit != null ? <span className={row.marginPerUnit < 0 ? 'text-red-600' : 'text-brand-700'}>{formatINR(row.marginPerUnit)}</span> : '—'}</td>
                  <td className="px-4 py-3"><StockCell row={row} busy={busyId === row.id} onAdjust={(d) => patch(row, { adjustBy: d })} /></td>
                  <td className="px-4 py-3">
                    <Switch
                      checked={row.isAvailable}
                      disabled={busyId === row.id}
                      label={`${row.medicine.name} available`}
                      onChange={(v) => patch(row, { isAvailable: v }, v ? `${row.medicine.name} is available again` : `${row.medicine.name} marked unavailable`)}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => setEditing(row)} className="rounded-lg p-2 text-ink-500 hover:bg-ink-100" aria-label={`Edit ${row.medicine.name}`}>
                      <Pencil className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {data?.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="text-ink-500">Page {page} of {data.totalPages}</span>
          <Button size="sm" variant="secondary" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}
      <Alert tone="neutral" className="mt-6">
        Stock is deducted automatically when you accept an order, and added back if an accepted order is cancelled or returned.
      </Alert>

      {editing && <EditModal row={editing} onClose={() => setEditing(null)} onSaved={(r) => { replaceRow(r); reload({ silent: true }); }} />}
      {adding && <AddModal onClose={() => setAdding(false)} onAdded={() => reload({ silent: true })} />}
    </div>
  );
}
