import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { SearchX, SlidersHorizontal } from 'lucide-react';
import { catalogApi } from '../api/index.js';
import { errorMessage } from '../api/client.js';
import { useDeliveryLocation } from '../context/LocationContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { MedicineGrid } from '../components/catalog/index.jsx';
import { Button, EmptyState, ErrorState } from '../components/ui/index.jsx';
import { pluralize } from '../utils/format.js';

const SORTS = [
  ['relevance', 'Relevance'],
  ['popular', 'Most popular'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['discount', 'Biggest discount'],
  ['name', 'Name (A–Z)'],
];
const PAGE_SIZE = 20;

/** Search results and category browsing share this page. */
export default function SearchPage() {
  const { slug: categorySlug } = useParams();
  const [params, setParams] = useSearchParams();
  const { pincode } = useDeliveryLocation();
  const q = params.get('q') ?? '';
  const sort = params.get('sort') ?? (q ? 'relevance' : 'popular');
  const inStock = params.get('inStock') === 'true';
  const hideRx = params.get('rx') === 'false';

  const categories = useAsync(() => catalogApi.categories(), []);
  const category = categories.data?.find((c) => c.slug === categorySlug);

  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  const query = {
    search: q || undefined,
    category: categorySlug,
    sort,
    pincode: pincode ?? undefined,
    inStock: inStock && pincode ? 'true' : undefined,
    rx: hideRx ? 'false' : undefined,
    limit: PAGE_SIZE,
  };
  const key = JSON.stringify(query);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPage(1);
    catalogApi
      .search({ ...query, page: 1 })
      .then((d) => {
        if (cancelled) return;
        setItems(d.items);
        setMeta({ total: d.total, totalPages: d.totalPages });
      })
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const d = await catalogApi.search({ ...query, page: page + 1 });
      setItems((prev) => [...prev, ...d.items]);
      setPage(page + 1);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  };

  const update = (k, v) => {
    const next = new URLSearchParams(params);
    if (v === undefined || v === null || v === '') next.delete(k);
    else next.set(k, v);
    setParams(next, { replace: true });
  };

  const title = categorySlug ? category?.name ?? 'Category' : q ? `Results for “${q}”` : 'All medicines';

  return (
    <div className="container-page py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {category?.description && <p className="mt-1 text-sm text-ink-500">{category.description}</p>}
        {!loading && <p className="mt-1 text-sm text-ink-500">{pluralize(meta.total, 'product')}</p>}
      </div>

      {/* Category chips */}
      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <Link
          to={`/search${q ? `?q=${encodeURIComponent(q)}` : ''}`}
          className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium ${!categorySlug ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300 bg-white text-ink-700 hover:border-ink-500'}`}
        >
          All
        </Link>
        {(categories.data ?? []).map((c) => (
          <Link
            key={c.id}
            to={`/category/${c.slug}`}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium ${categorySlug === c.slug ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300 bg-white text-ink-700 hover:border-ink-500'}`}
          >
            {c.name}
          </Link>
        ))}
      </div>

      {/* Filters */}
      <div className="card mb-6 flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-ink-700">
          <SlidersHorizontal className="size-4" /> Filters
        </span>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-ink-500">Sort</span>
          <select value={sort} onChange={(e) => update('sort', e.target.value)} className="rounded-lg border border-ink-300 bg-white px-2 py-1.5 text-sm focus:border-brand-500 focus:outline-none">
            {SORTS.filter(([v]) => v !== 'relevance' || q).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className={`flex items-center gap-2 text-sm ${pincode ? '' : 'opacity-50'}`} title={pincode ? '' : 'Set your delivery location first'}>
          <input
            type="checkbox"
            className="size-4 accent-brand-600"
            checked={inStock}
            disabled={!pincode}
            onChange={(e) => update('inStock', e.target.checked ? 'true' : undefined)}
          />
          In stock near {pincode ?? 'you'}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-brand-600" checked={hideRx} onChange={(e) => update('rx', e.target.checked ? 'false' : undefined)} />
          Hide prescription items
        </label>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => setParams(new URLSearchParams(params))} />
      ) : !loading && items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No medicines found"
          message={q ? 'Try a different name, a generic name, or check the spelling.' : 'Try removing some filters.'}
          action={<Button variant="secondary" to="/search">Clear search</Button>}
        />
      ) : (
        <>
          <MedicineGrid medicines={items} loading={loading} />
          {!loading && page < meta.totalPages && (
            <div className="mt-8 flex justify-center">
              <Button variant="secondary" loading={loadingMore} onClick={loadMore}>
                Load more
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
