import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';

/** Medicine search box. Submitting goes to /search?q=… */
export function SearchBar({ size = 'md', autoFocus = false, className = '' }) {
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const navigate = useNavigate();

  useEffect(() => setQ(params.get('q') ?? ''), [params]);

  const submit = (e) => {
    e.preventDefault();
    const term = q.trim();
    navigate(term ? `/search?q=${encodeURIComponent(term)}` : '/search');
  };

  const h = size === 'lg' ? 'h-14 text-base pl-12' : 'h-11 text-sm pl-10';
  return (
    <form onSubmit={submit} role="search" className={`relative ${className}`}>
      <Search className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-ink-500 ${size === 'lg' ? 'left-4 size-5' : 'left-3.5 size-4'}`} />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search medicines, e.g. Dolo 650, ORS, bandage…"
        aria-label="Search medicines"
        autoFocus={autoFocus}
        className={`w-full rounded-2xl border border-ink-300 bg-white pr-24 text-ink-900 placeholder:text-ink-500 transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100 focus:outline-none ${h}`}
      />
      <button
        type="submit"
        className={`absolute right-1.5 top-1/2 -translate-y-1/2 rounded-xl bg-brand-600 px-4 font-semibold text-white hover:bg-brand-700 ${size === 'lg' ? 'h-11 text-sm' : 'h-8 text-xs'}`}
      >
        Search
      </button>
    </form>
  );
}
