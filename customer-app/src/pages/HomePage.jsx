import { Link } from 'react-router-dom';
import { ArrowRight, BadgePercent, Bike, ClipboardList, PackageCheck, RotateCcw, ShieldCheck, Store, Truck } from 'lucide-react';
import { catalogApi, customerApi, orderApi } from '../api/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useConfig } from '../context/ConfigContext.jsx';
import { useDeliveryLocation } from '../context/LocationContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { SearchBar } from '../components/layout/SearchBar.jsx';
import {
  CategoryTile,
  MedicineGrid,
  PharmacyCard,
  SectionHeader,
  TemplateCard,
  MedicineThumb,
} from '../components/catalog/index.jsx';
import { Badge, Button, ErrorState, Skeleton } from '../components/ui/index.jsx';
import { StatusBadge } from '../components/orders/index.jsx';
import { formatINR } from '../utils/format.js';

function Hero() {
  const { freeDeliveryAbove } = useConfig();
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500">
      <div className="absolute -right-20 -top-28 size-96 rounded-full bg-white/10" />
      <div className="absolute -bottom-40 right-1/3 size-80 rounded-full bg-brand-800/30" />
      <div className="container-page relative grid items-center gap-10 py-12 md:py-16 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <Badge tone="green" className="!bg-white/15 !text-white !ring-white/20">
            <Store className="size-3.5" /> Powered by your local pharmacies
          </Badge>
          <h1 className="mt-4 max-w-xl text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
            Medicines from nearby pharmacies, delivered fast.
          </h1>
          <p className="mt-4 max-w-lg text-base text-brand-50/90">
            Order everyday health essentials. A licensed pharmacy near you prepares it and a MediRush rider brings it home.
          </p>
          <SearchBar size="lg" className="mt-8 max-w-xl" />
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-brand-50">
            <span className="flex items-center gap-2"><Truck className="size-4" /> Free delivery above {formatINR(freeDeliveryAbove)}</span>
            <span className="flex items-center gap-2"><ShieldCheck className="size-4" /> Secure delivery code</span>
            <span className="flex items-center gap-2"><BadgePercent className="size-4" /> Save on MRP</span>
          </div>
        </div>
        <div className="hidden lg:block">
          <div className="card rotate-1 p-5 shadow-lift">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">How MediRush works</p>
            <ol className="mt-4 space-y-4">
              {[
                [ClipboardList, 'You place an order', 'Pick medicines and pay your way.'],
                [Store, 'A nearby pharmacy accepts', 'Your order is prepared and packed.'],
                [Bike, 'A rider picks it up', 'Track every step in real time.'],
                [PackageCheck, 'Delivered to your door', 'Share your code to receive it.'],
              ].map(([Icon, title, text], i) => (
                <li key={title} className="flex gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <Icon className="size-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">
                      {i + 1}. {title}
                    </p>
                    <p className="text-xs text-ink-500">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Shortcut to the most recent in-progress order. */
function ActiveOrderBanner() {
  const { data } = useAsync(() => orderApi.list({ scope: 'active', limit: 1 }), []);
  const order = data?.items?.[0];
  if (!order) return null;
  return (
    <div className="container-page -mt-6 relative z-10">
      <Link to={`/orders/${order.id}`} className="card flex items-center gap-4 p-4 shadow-lift transition hover:border-brand-200">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
          <Truck className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-500">Order {order.orderNumber}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <StatusBadge status={order.status} label={order.statusLabel} />
            <span className="truncate text-sm text-ink-500">{order.previewItems.join(', ')}</span>
          </div>
        </div>
        <span className="hidden items-center gap-1 text-sm font-semibold text-brand-700 sm:flex">
          Track order <ArrowRight className="size-4" />
        </span>
      </Link>
    </div>
  );
}

function PromoBanners() {
  const { freeDeliveryAbove, deliveryFee } = useConfig();
  const banners = [
    {
      title: `Free delivery above ${formatINR(freeDeliveryAbove)}`,
      text: `Otherwise just ${formatINR(deliveryFee)} per order. No hidden charges.`,
      to: '/search?sort=popular',
      cta: 'Start shopping',
      tone: 'from-brand-600 to-brand-500 text-white',
    },
    {
      title: 'Stock up your first-aid kit',
      text: 'Bandages, antiseptics and more in one ready-made list.',
      to: '/collections/first-aid-essentials',
      cta: 'View list',
      tone: 'from-rose-50 to-white text-ink-900',
    },
    {
      title: 'Best savings on MRP',
      text: 'Discover the biggest discounts across categories.',
      to: '/search?sort=discount',
      cta: 'See offers',
      tone: 'from-amber-50 to-white text-ink-900',
    },
  ];
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {banners.map((b) => (
        <Link key={b.title} to={b.to} className={`card flex flex-col justify-between gap-6 bg-gradient-to-br p-5 transition hover:-translate-y-0.5 hover:shadow-lift ${b.tone}`}>
          <div>
            <h3 className="text-lg font-bold">{b.title}</h3>
            <p className="mt-1 text-sm opacity-80">{b.text}</p>
          </div>
          <span className="flex items-center gap-1 text-sm font-semibold">
            {b.cta} <ArrowRight className="size-4" />
          </span>
        </Link>
      ))}
    </div>
  );
}

function QuickReorder({ pincode }) {
  const { add } = useCart();
  const toast = useToast();
  const { data, loading } = useAsync(() => customerApi.frequent({ pincode: pincode ?? undefined, limit: 6 }), [pincode]);
  if (loading) return <Skeleton className="h-28" />;
  if (!data?.length) return null;
  return (
    <section>
      <SectionHeader title="Buy again" subtitle="Your frequently ordered items" to="/orders" linkLabel="Order history" />
      <div className="flex gap-3 overflow-x-auto pb-2">
        {data.map(({ medicine, timesOrdered }) => (
          <div key={medicine.id} className="card flex w-72 shrink-0 items-center gap-3 p-3">
            <MedicineThumb medicine={medicine} className="size-16 shrink-0" />
            <div className="min-w-0 flex-1">
              <Link to={`/medicine/${medicine.slug}`} className="line-clamp-1 text-sm font-semibold hover:text-brand-700">
                {medicine.name}
              </Link>
              <p className="text-xs text-ink-500">Ordered {timesOrdered}× · {formatINR(medicine.sellingPrice)}</p>
              <button
                onClick={() => {
                  add(medicine, 1);
                  toast.success(`${medicine.name} added to cart`);
                }}
                disabled={medicine.availability && !medicine.availability.inStock}
                className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800 disabled:text-ink-500"
              >
                <RotateCcw className="size-3.5" /> {medicine.availability && !medicine.availability.inStock ? 'Unavailable nearby' : 'Add again'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function HomePage() {
  const { isAuthenticated } = useAuth();
  const { pincode } = useDeliveryLocation();
  const categories = useAsync(() => catalogApi.categories(), []);
  const popular = useAsync(() => catalogApi.popular({ pincode: pincode ?? undefined, limit: 10 }), [pincode]);
  const templates = useAsync(() => catalogApi.templates(), []);
  const pharmacies = useAsync(() => catalogApi.featuredPharmacies({ pincode: pincode ?? undefined, limit: 6 }), [pincode]);

  return (
    <>
      <Hero />
      {isAuthenticated && <ActiveOrderBanner />}

      <div className="container-page mt-10 space-y-12">
        <section>
          <SectionHeader title="Shop by category" to="/search" linkLabel="All medicines" />
          {categories.error ? (
            <ErrorState message={categories.error} onRetry={categories.reload} />
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {categories.loading
                ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28" />)
                : categories.data.map((c) => <CategoryTile key={c.id} category={c} />)}
            </div>
          )}
        </section>

        <PromoBanners />

        {isAuthenticated && <QuickReorder pincode={pincode} />}

        <section>
          <SectionHeader
            title="Popular medicines"
            subtitle={pincode ? `Availability shown for ${pincode}` : 'Set your location to see what’s in stock nearby'}
            to="/search?sort=popular"
          />
          {popular.error ? <ErrorState message={popular.error} onRetry={popular.reload} /> : <MedicineGrid medicines={popular.data ?? []} loading={popular.loading} />}
        </section>

        <section>
          <SectionHeader title="Essentials collections" subtitle="Ready-made shopping lists — not prescriptions or medical advice" to="/collections" />
          <div className="grid gap-4 md:grid-cols-3">
            {templates.loading
              ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-44" />)
              : (templates.data ?? []).map((t) => <TemplateCard key={t.id} template={t} />)}
          </div>
        </section>

        <section>
          <SectionHeader title="Local pharmacies" subtitle={pincode ? `Serving ${pincode}` : 'Our partner pharmacies'} />
          {pharmacies.loading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-20" />)}
            </div>
          ) : pharmacies.data?.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {pharmacies.data.map((p) => <PharmacyCard key={p.id} pharmacy={p} />)}
            </div>
          ) : (
            <div className="card p-6 text-center text-sm text-ink-500">
              We don’t have partner pharmacies in {pincode} yet.{' '}
              <Button variant="ghost" size="sm" to="/search">Browse the catalog</Button>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
