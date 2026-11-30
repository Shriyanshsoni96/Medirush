import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bandage,
  ChevronRight,
  Droplets,
  FileText,
  FlaskConical,
  HeartPulse,
  Leaf,
  Pill,
  ShoppingCart,
  Sparkles,
  Star,
  Store,
  Thermometer,
  Wind,
} from 'lucide-react';
import { useCart } from '../../context/CartContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Badge, Button, Price, QuantityStepper, Skeleton } from '../ui/index.jsx';
import { formatINR } from '../../utils/format.js';

/* Visual identity per category: soft tint behind the pack illustration (icon fallback). */
export const CATEGORY_STYLE = {
  'pain-relief': { icon: Pill, tint: 'bg-rose-50 text-rose-600' },
  'cold-and-cough': { icon: Thermometer, tint: 'bg-sky-50 text-sky-600' },
  'vitamins-and-supplements': { icon: Sparkles, tint: 'bg-amber-50 text-amber-600' },
  'first-aid': { icon: Bandage, tint: 'bg-red-50 text-red-600' },
  'digestive-health': { icon: Leaf, tint: 'bg-lime-50 text-lime-700' },
  'personal-care': { icon: HeartPulse, tint: 'bg-violet-50 text-violet-600' },
};
const FORM_ICON = { SYRUP: FlaskConical, SUSPENSION: FlaskConical, LIQUID: Droplets, DROPS: Droplets, SPRAY: Wind, BANDAGE: Bandage };

/* Generic pack illustrations in public/images/medicines (same mapping as backend/seed/data/catalog.js). */
const FORM_IMAGE = {
  TABLET: 'tablet',
  CAPSULE: 'capsule',
  SYRUP: 'bottle',
  SUSPENSION: 'bottle',
  LIQUID: 'bottle',
  DROPS: 'bottle',
  SPRAY: 'spray',
  GEL: 'tube',
  CREAM: 'tube',
  OINTMENT: 'jar',
  POWDER: 'powder',
  SACHET: 'powder',
  LOZENGE: 'lozenge',
  BANDAGE: 'bandage',
  DEVICE: 'device',
  OTHER: 'box',
};

const medicineImage = (medicine) =>
  medicine.images?.[0] ?? (medicine.form ? `/images/medicines/${FORM_IMAGE[medicine.form] ?? 'box'}.svg` : null);

export function MedicineThumb({ medicine, className = 'h-32' }) {
  const style = CATEGORY_STYLE[medicine.category?.slug] ?? { icon: Pill, tint: 'bg-brand-50 text-brand-600' };
  const Icon = FORM_ICON[medicine.form] ?? style.icon;
  const src = medicineImage(medicine);
  const [failed, setFailed] = useState(false);
  return (
    <div className={`flex items-center justify-center overflow-hidden rounded-xl ${style.tint} ${className}`}>
      {src && !failed ? (
        <img
          src={src}
          alt={medicine.name ?? ''}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-4/5 w-4/5 object-contain"
        />
      ) : (
        <Icon className="size-10 opacity-80" strokeWidth={1.5} />
      )}
    </div>
  );
}

/** Stock badge for the delivery pincode. `availability` null = unknown (no location yet). */
export function AvailabilityBadge({ availability }) {
  if (!availability) return null;
  if (!availability.inStock) return <Badge tone="red">Not available nearby</Badge>;
  if (availability.maxQuantity <= 3) return <Badge tone="amber">Only {availability.maxQuantity} left nearby</Badge>;
  return <Badge tone="green">In stock nearby</Badge>;
}

export const RxBadge = () => (
  <Badge tone="blue">
    <FileText className="size-3" /> Rx required
  </Badge>
);

/** Add-to-cart control that turns into a quantity stepper once added. */
export function AddToCart({ medicine, size = 'md', block }) {
  const { quantityOf, add, setQuantity, maxQtyPerItem } = useCart();
  const toast = useToast();
  const qty = quantityOf(medicine.id);
  const unavailable = medicine.availability && !medicine.availability.inStock;
  const max = medicine.availability?.inStock ? Math.min(maxQtyPerItem, medicine.availability.maxQuantity) : maxQtyPerItem;

  if (qty > 0) {
    return <QuantityStepper value={qty} max={max} size={size} onChange={(q) => setQuantity(medicine.id, q)} />;
  }
  return (
    <Button
      size={size === 'sm' ? 'sm' : 'md'}
      variant={unavailable ? 'secondary' : 'primary'}
      icon={ShoppingCart}
      disabled={unavailable}
      block={block}
      onClick={() => {
        add(medicine, 1);
        toast.success(`${medicine.name} added to cart`);
      }}
    >
      {unavailable ? 'Unavailable' : 'Add'}
    </Button>
  );
}

export function MedicineCard({ medicine }) {
  return (
    <div className="card group flex flex-col p-3 transition hover:-translate-y-0.5 hover:shadow-lift">
      <Link to={`/medicine/${medicine.slug}`} className="block">
        <div className="relative">
          <MedicineThumb medicine={medicine} />
          {medicine.discountPercent > 0 && (
            <span className="absolute left-2 top-2 rounded-md bg-brand-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
              {medicine.discountPercent}% OFF
            </span>
          )}
        </div>
        <h3 className="mt-3 line-clamp-2 min-h-10 text-sm font-semibold text-ink-900 group-hover:text-brand-700">{medicine.name}</h3>
        <p className="mt-0.5 truncate text-xs text-ink-500">{medicine.packSize}</p>
      </Link>
      <div className="mt-2 flex min-h-5 flex-wrap gap-1">
        {medicine.requiresPrescription && <RxBadge />}
        <AvailabilityBadge availability={medicine.availability} />
      </div>
      <div className="mt-auto flex items-end justify-between gap-2 pt-3">
        <Price price={medicine.sellingPrice} mrp={medicine.mrp} size="sm" />
        <AddToCart medicine={medicine} size="sm" />
      </div>
    </div>
  );
}

export function MedicineGrid({ medicines, loading, count = 10 }) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {Array.from({ length: count }, (_, i) => (
          <Skeleton key={i} className="h-72" />
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {medicines.map((m) => (
        <MedicineCard key={m.id} medicine={m} />
      ))}
    </div>
  );
}

export function CategoryTile({ category }) {
  const style = CATEGORY_STYLE[category.slug] ?? { icon: Pill, tint: 'bg-brand-50 text-brand-600' };
  const Icon = style.icon;
  return (
    <Link
      to={`/category/${category.slug}`}
      className="card flex flex-col items-center gap-2 px-3 py-4 text-center transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift"
    >
      <span className={`flex size-12 items-center justify-center rounded-2xl ${style.tint}`}>
        <Icon className="size-6" />
      </span>
      <span className="text-sm font-semibold leading-tight text-ink-900">{category.name}</span>
    </Link>
  );
}

export function TemplateCard({ template }) {
  return (
    <Link
      to={`/collections/${template.slug}`}
      className="card group flex flex-col justify-between gap-4 bg-gradient-to-br from-white to-brand-50/60 p-5 transition hover:-translate-y-0.5 hover:shadow-lift"
    >
      {template.image && (
        <img
          src={template.image}
          alt=""
          loading="lazy"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
          className="-mx-5 -mt-5 aspect-[2/1] w-[calc(100%+2.5rem)] max-w-none rounded-t-2xl object-cover"
        />
      )}
      <div>
        <Badge tone="green">{template.itemCount} items</Badge>
        <h3 className="mt-3 text-lg font-bold text-ink-900">{template.name}</h3>
        <p className="mt-1 text-sm text-ink-500">{template.description}</p>
      </div>
      <div className="flex items-center justify-between">
        <div className="text-sm">
          <span className="font-bold text-ink-900">{formatINR(template.estimatedTotal)}</span>{' '}
          <span className="text-xs text-ink-500 line-through">{formatINR(template.estimatedMrp)}</span>
        </div>
        <span className="flex items-center gap-1 text-sm font-semibold text-brand-700 group-hover:gap-2">
          View list <ChevronRight className="size-4" />
        </span>
      </div>
    </Link>
  );
}

export function PharmacyCard({ pharmacy }) {
  return (
    <div className="card flex items-center gap-4 p-4">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Store className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-ink-900">{pharmacy.name}</p>
        <p className="truncate text-xs text-ink-500">{pharmacy.area}</p>
        <div className="mt-1.5 flex items-center gap-2">
          {pharmacy.ratingCount > 0 && (
            <span className="flex items-center gap-1 text-xs font-semibold text-ink-700">
              <Star className="size-3.5 fill-amber-400 text-amber-400" /> {pharmacy.ratingAvg.toFixed(1)}
              <span className="font-normal text-ink-500">({pharmacy.ratingCount})</span>
            </span>
          )}
          <Badge tone={pharmacy.isOnline ? 'green' : 'gray'}>{pharmacy.isOnline ? 'Open now' : 'Closed'}</Badge>
        </div>
      </div>
    </div>
  );
}

export function SectionHeader({ title, subtitle, to, linkLabel = 'See all' }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-ink-900">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {to && (
        <Link to={to} className="flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800">
          {linkLabel} <ChevronRight className="size-4" />
        </Link>
      )}
    </div>
  );
}
