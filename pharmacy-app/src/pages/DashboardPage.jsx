import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bike, BellRing, Boxes, ChevronRight, ClipboardCheck, PackageCheck, Search, Undo2 } from 'lucide-react';
import { inventoryApi, offerApi, orderApi, statsApi } from '../api/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useConfig } from '../hooks/useConfig.js';
import { usePolling } from '../hooks/usePolling.js';
import { OfferCard, OrderDrawer, OrderRow } from '../components/orders/index.jsx';
import { EmptyState, Skeleton } from '../components/ui/index.jsx';
import { formatINR } from '../utils/format.js';

const PIPELINE = [
  ['accepted', 'Accepted', ClipboardCheck, 'bg-sky-50 text-sky-700'],
  ['preparing', 'Preparing', Search, 'bg-violet-50 text-violet-700'],
  ['packed', 'Packed', PackageCheck, 'bg-amber-50 text-amber-700'],
  ['ready', 'Ready / awaiting rider', Bike, 'bg-brand-50 text-brand-700'],
];

function useBoard() {
  const [counts, setCounts] = useState(null);
  const [queue, setQueue] = useState([]);
  const load = async () => {
    const tabs = [...PIPELINE.map(([t]) => t), 'returns'];
    const results = await Promise.all(tabs.map((tab) => orderApi.list({ tab, limit: 10 }).catch(() => null)));
    setCounts(Object.fromEntries(tabs.map((t, i) => [t, results[i]?.total ?? 0])));
    // "To do" list: everything the pharmacy must act on, oldest first.
    setQueue(results.slice(0, 3).flatMap((r) => r?.items ?? []).concat(results[4]?.items.filter((o) => o.status === 'DELIVERY_FAILED') ?? []));
  };
  return { counts, queue, load };
}

export default function DashboardPage() {
  const { pharmacy } = useAuth();
  const { pharmacyOfferTtlMin } = useConfig();
  const toast = useToast();
  const [offers, setOffers] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [today, setToday] = useState(null);
  const [inventory, setInventory] = useState(null);
  const board = useBoard();
  const seen = useRef(new Set());

  const loadOffers = async () => {
    const list = await offerApi.list().catch(() => null);
    if (!list) return;
    const fresh = list.filter((o) => !seen.current.has(o.id));
    if (seen.current.size && fresh.length) {
      document.title = `(${list.length}) New order! — MediRush Partner`;
      toast.info(`New order ${fresh[0].orderNumber} — accept within ${pharmacyOfferTtlMin} minutes`);
    } else if (!list.length) document.title = 'MediRush Partner — Pharmacy';
    list.forEach((o) => seen.current.add(o.id));
    setOffers(list);
  };

  const loadKpis = () => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    statsApi.summary({ from: start.toISOString() }).then(setToday).catch(() => {});
    inventoryApi.list({ limit: 1 }).then((d) => setInventory(d.summary)).catch(() => {});
  };

  const refreshBoard = () => {
    board.load();
    loadKpis();
  };

  const refreshAll = () => {
    loadOffers();
    refreshBoard();
  };

  useEffect(() => {
    refreshAll();
    return () => {
      document.title = 'MediRush Partner — Pharmacy';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  usePolling(loadOffers, 5_000);
  usePolling(refreshBoard, 15_000);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-ink-500">Today at {pharmacy.name}</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Completed today', today?.orders.completed ?? '—'],
          ['Sales today', today ? formatINR(today.sales.revenue) : '—'],
          ['Offers accepted today', today ? `${today.offers.accepted}/${today.offers.received}` : '—'],
          ['Low-stock items', inventory?.lowStock ?? '—', inventory?.lowStock ? '/inventory?filter=low' : null],
        ].map(([label, value, to]) => {
          const body = (
            <>
              <p className="text-xs font-medium text-ink-500">{label}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
            </>
          );
          return to ? (
            <Link key={label} to={to} className="card p-4 hover:border-amber-300">{body}</Link>
          ) : (
            <div key={label} className="card p-4">{body}</div>
          );
        })}
      </div>

      {/* Incoming offers */}
      <section>
        <div className="mb-3 flex items-center gap-2">
          <BellRing className="size-5 text-brand-600" />
          <h2 className="text-lg font-semibold">Incoming orders</h2>
          {offers?.length > 0 && <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">{offers.length}</span>}
        </div>
        {offers === null ? (
          <Skeleton className="h-48" />
        ) : offers.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={BellRing}
              title={pharmacy.isOnline ? 'Waiting for new orders' : 'You are offline'}
              message={pharmacy.isOnline ? `New orders appear here automatically. You’ll have ${pharmacyOfferTtlMin} minutes to accept each one.` : 'Go online to start receiving orders from customers nearby.'}
            />
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {offers.map((o) => (
              <OfferCard key={o.id} offer={o} totalSeconds={pharmacyOfferTtlMin * 60} onDone={refreshAll} />
            ))}
          </div>
        )}
      </section>

      {/* Pipeline */}
      <section>
        <h2 className="mb-3 text-lg font-semibold">Order pipeline</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {PIPELINE.map(([tab, label, Icon, tone]) => (
            <Link key={tab} to={`/orders?tab=${tab}`} className="card flex items-center gap-3 p-4 transition hover:shadow-lift">
              <span className={`flex size-11 items-center justify-center rounded-xl ${tone}`}><Icon className="size-5" /></span>
              <div>
                <p className="text-2xl font-bold tabular-nums">{board.counts ? board.counts[tab] : '—'}</p>
                <p className="text-xs text-ink-500">{label}</p>
              </div>
            </Link>
          ))}
        </div>
        {board.counts?.returns > 0 && (
          <Link to="/orders?tab=returns" className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <Undo2 className="size-4" /> {board.counts.returns} failed / returned deliveries need attention <ChevronRight className="ml-auto size-4" />
          </Link>
        )}
      </section>

      {/* To do */}
      <section>
        <h2 className="mb-3 text-lg font-semibold">Your to-do list</h2>
        <div className="card divide-y divide-ink-100">
          {board.queue.length === 0 ? (
            <EmptyState icon={Boxes} title="Nothing to prepare right now" message="Accepted orders that need preparing or packing will show up here." />
          ) : (
            board.queue.map((o) => <OrderRow key={o.id} order={o} onOpen={(x) => setOpenId(x.id)} />)
          )}
        </div>
        {inventory?.outOfStock > 0 && (
          <p className="mt-3 flex items-center gap-2 text-sm text-amber-800">
            <AlertTriangle className="size-4" /> {inventory.outOfStock} items are out of stock.{' '}
            <Link to="/inventory?filter=out" className="font-semibold underline">Restock</Link>
          </p>
        )}
      </section>

      <OrderDrawer orderId={openId} onClose={() => setOpenId(null)} onChanged={refreshBoard} />
    </div>
  );
}
