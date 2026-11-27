import { Link, useParams } from 'react-router-dom';
import { ChevronRight, FileText, Info, MapPin, ShieldCheck, Truck } from 'lucide-react';
import { catalogApi } from '../api/index.js';
import { useConfig } from '../context/ConfigContext.jsx';
import { useDeliveryLocation } from '../context/LocationContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { AddToCart, AvailabilityBadge, MedicineThumb, RxBadge } from '../components/catalog/index.jsx';
import { Alert, ErrorState, PageLoader, Price } from '../components/ui/index.jsx';
import { formatINR } from '../utils/format.js';

const FORM_LABEL = (f) => (f ? f.charAt(0) + f.slice(1).toLowerCase() : '');

export default function MedicineDetailPage() {
  const { slug } = useParams();
  const { pincode } = useDeliveryLocation();
  const { freeDeliveryAbove } = useConfig();
  const { data: m, loading, error, reload } = useAsync(() => catalogApi.medicine(slug, { pincode: pincode ?? undefined }), [slug, pincode]);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <div className="container-page py-8">
      <nav className="mb-6 flex items-center gap-1 text-sm text-ink-500" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-brand-700">Home</Link>
        <ChevronRight className="size-4" />
        <Link to={`/category/${m.category.slug}`} className="hover:text-brand-700">{m.category.name}</Link>
        <ChevronRight className="size-4" />
        <span className="truncate text-ink-700">{m.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
        <div className="card p-6">
          <MedicineThumb medicine={m} className="h-72 sm:h-96" />
        </div>

        <div>
          <p className="text-sm font-medium text-brand-700">{m.manufacturer}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{m.name}</h1>
          <p className="mt-1 text-sm text-ink-500">
            {m.packSize} · {FORM_LABEL(m.form)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {m.requiresPrescription && <RxBadge />}
            <AvailabilityBadge availability={m.availability} />
          </div>

          <div className="card mt-6 p-5">
            <Price price={m.sellingPrice} mrp={m.mrp} size="lg" />
            <p className="mt-1 text-xs text-ink-500">Inclusive of all taxes (GST included)</p>
            <div className="mt-5 flex items-center gap-3">
              <AddToCart medicine={m} />
              {m.availability?.inStock && <span className="text-xs text-ink-500">Max {m.availability.maxQuantity} per order</span>}
            </div>
            {!pincode && (
              <p className="mt-4 flex items-center gap-2 text-sm text-ink-500">
                <MapPin className="size-4 text-brand-600" /> Set your delivery location to check stock at nearby pharmacies.
              </p>
            )}
            <ul className="mt-5 space-y-2 border-t border-ink-100 pt-4 text-sm text-ink-700">
              <li className="flex items-center gap-2"><Truck className="size-4 text-brand-600" /> Free delivery on orders above {formatINR(freeDeliveryAbove)}</li>
              <li className="flex items-center gap-2"><ShieldCheck className="size-4 text-brand-600" /> Packed by a licensed local pharmacy</li>
            </ul>
          </div>

          {m.requiresPrescription && (
            <Alert tone="info" icon={FileText} title="Prescription required" className="mt-4">
              Keep a valid prescription from a registered doctor ready. The rider will check it before handing over your order.
            </Alert>
          )}

          <section className="mt-8">
            <h2 className="text-lg font-semibold">Product details</h2>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              {m.genericName && (<><dt className="text-ink-500">Composition</dt><dd>{m.genericName}</dd></>)}
              <dt className="text-ink-500">Manufacturer</dt><dd>{m.manufacturer}</dd>
              <dt className="text-ink-500">Pack</dt><dd>{m.packSize}</dd>
              <dt className="text-ink-500">Category</dt><dd>{m.category.name}</dd>
            </dl>
            {m.description && <p className="mt-4 text-sm leading-relaxed text-ink-700">{m.description}</p>}
            <Alert tone="neutral" icon={Info} className="mt-6">
              Information is for reference only and is not medical advice. Read the label and consult a doctor or pharmacist before use.
            </Alert>
          </section>
        </div>
      </div>
    </div>
  );
}
