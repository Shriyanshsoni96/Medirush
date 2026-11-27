import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import { orderApi } from '../api/index.js';
import { useAsync } from '../hooks/useAsync.js';
import { usePolling } from '../hooks/usePolling.js';
import { OrderDrawer, OrderRow } from '../components/orders/index.jsx';
import { Button, EmptyState, ErrorState, PageHeader, Skeleton } from '../components/ui/index.jsx';

const TABS = [
  ['accepted', 'Accepted', 'Accepted orders waiting to be prepared.'],
  ['preparing', 'Preparing', 'Orders being picked from the shelves.'],
  ['packed', 'Packed', 'Packed orders — mark them ready for pickup.'],
  ['ready', 'Ready for pickup', 'Waiting for a rider to collect.'],
  ['dispatched', 'Out for delivery', 'Picked up by a rider.'],
  ['completed', 'Completed', 'Delivered orders.'],
  ['returns', 'Returns', 'Failed deliveries coming back to the store.'],
  ['cancelled', 'Cancelled', 'Orders cancelled after acceptance.'],
  ['rejected', 'Declined / missed', 'Offers you declined or let expire.'],
];
const LIVE = ['accepted', 'preparing', 'packed', 'ready', 'dispatched', 'returns'];

export default function OrdersPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(([t]) => t === params.get('tab')) ? params.get('tab') : 'accepted';
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);
  const { data, loading, error, reload } = useAsync(() => orderApi.list({ tab, page, limit: 20 }), [tab, page]);
  usePolling(() => reload({ silent: true }), 15_000, LIVE.includes(tab));

  const current = TABS.find(([t]) => t === tab);
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Orders" subtitle={current[2]} />
      <div className="-mx-4 mb-5 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {TABS.map(([t, label]) => (
          <button
            key={t}
            onClick={() => {
              setParams({ tab: t });
              setPage(1);
            }}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-sm font-semibold ${tab === t ? 'bg-ink-900 text-white' : 'bg-white text-ink-700 ring-1 ring-ink-100 hover:bg-ink-50'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : data.items.length === 0 ? (
          <EmptyState icon={ClipboardList} title={`No ${current[1].toLowerCase()} orders`} message="Orders will appear here as they move through your workflow." />
        ) : (
          <div className="divide-y divide-ink-100">
            {data.items.map((o) => (
              <OrderRow key={o.id} order={o} onOpen={tab === 'rejected' ? () => {} : (x) => setOpenId(x.id)} />
            ))}
          </div>
        )}
      </div>
      {data?.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="text-ink-500">Page {page} of {data.totalPages}</span>
          <Button size="sm" variant="secondary" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}
      <OrderDrawer orderId={openId} onClose={() => setOpenId(null)} onChanged={() => reload({ silent: true })} />
    </div>
  );
}
