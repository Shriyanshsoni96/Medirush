import { useNavigate, useParams } from 'react-router-dom';
import { Info, ListChecks } from 'lucide-react';
import { catalogApi } from '../api/index.js';
import { useCart } from '../context/CartContext.jsx';
import { useDeliveryLocation } from '../context/LocationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { AvailabilityBadge, MedicineThumb, RxBadge, TemplateCard } from '../components/catalog/index.jsx';
import { Alert, Button, ErrorState, PageHeader, PageLoader, Skeleton } from '../components/ui/index.jsx';
import { formatINR } from '../utils/format.js';

export function CollectionsPage() {
  const { data, loading, error, reload } = useAsync(() => catalogApi.templates(), []);
  return (
    <div className="container-page py-8">
      <PageHeader title="Essentials collections" subtitle="Ready-made shopping lists to save you time." />
      <Alert tone="neutral" icon={Info} className="mb-6">
        Collections are shopping lists for convenience. They are not prescriptions or medical recommendations.
      </Alert>
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {loading ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-44" />) : data.map((t) => <TemplateCard key={t.id} template={t} />)}
        </div>
      )}
    </div>
  );
}

export function CollectionDetailPage() {
  const { slug } = useParams();
  const { pincode } = useDeliveryLocation();
  const { addMany } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const { data: t, loading, error, reload } = useAsync(() => catalogApi.template(slug, { pincode: pincode ?? undefined }), [slug, pincode]);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const addable = t.items.filter((i) => !i.medicine.availability || i.medicine.availability.inStock);
  const skipped = t.items.length - addable.length;

  const addAll = () => {
    addMany(addable.map((i) => ({ medicine: i.medicine, quantity: i.quantity })));
    toast.success(`${addable.length} items added to your cart${skipped ? ` (${skipped} unavailable nearby skipped)` : ''}`);
    navigate('/cart');
  };

  return (
    <div className="container-page py-8">
      {t.image && (
        <img
          src={t.image}
          alt=""
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
          className="mb-6 h-40 w-full rounded-2xl object-cover sm:h-56"
        />
      )}
      <PageHeader
        title={t.name}
        subtitle={t.description}
        action={
          <Button icon={ListChecks} onClick={addAll} disabled={addable.length === 0}>
            Add {addable.length} items · {formatINR(addable.reduce((s, i) => s + i.medicine.sellingPrice * i.quantity, 0))}
          </Button>
        }
      />
      <Alert tone="neutral" icon={Info} className="mb-6">
        {t.disclaimer}
      </Alert>
      <div className="card divide-y divide-ink-100">
        {t.items.map(({ medicine: m, quantity }) => (
          <div key={m.id} className="flex items-center gap-4 p-4">
            <MedicineThumb medicine={m} className="size-16 shrink-0" />
            <div className="min-w-0 flex-1">
              <button onClick={() => navigate(`/medicine/${m.slug}`)} className="text-left text-sm font-semibold hover:text-brand-700">
                {m.name}
              </button>
              <p className="text-xs text-ink-500">{m.packSize}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {m.requiresPrescription && <RxBadge />}
                <AvailabilityBadge availability={m.availability} />
              </div>
            </div>
            <div className="text-right text-sm">
              <p className="font-semibold">{formatINR(m.sellingPrice * quantity)}</p>
              <p className="text-xs text-ink-500">Qty {quantity}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
