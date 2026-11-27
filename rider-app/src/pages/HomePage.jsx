import { useCallback, useEffect, useState } from 'react';
import { Bike, PartyPopper, Power } from 'lucide-react';
import { deliveryApi } from '../api/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { usePolling } from '../hooks/usePolling.js';
import { ActiveDelivery, RequestCard } from '../components/delivery/index.jsx';
import { OnlineSwitch } from '../components/layout/RiderLayout.jsx';
import { Button, EmptyState, Skeleton } from '../components/ui/index.jsx';

/**
 * Rider home: shows the active delivery (one at a time) or, when free,
 * the open delivery requests in the rider's pincodes (refreshed every 8 s).
 */
export default function HomePage() {
  const { rider, refreshRider } = useAuth();
  const [active, setActive] = useState(undefined); // undefined = loading, null = none
  const [requests, setRequests] = useState(null);
  const [justDelivered, setJustDelivered] = useState(false);

  const loadActive = useCallback(() => deliveryApi.active().then(setActive).catch(() => {}), []);
  const loadRequests = useCallback(() => deliveryApi.requests().then(setRequests).catch(() => {}), []);

  useEffect(() => {
    loadActive();
  }, [loadActive]);
  useEffect(() => {
    if (active === null) loadRequests();
  }, [active, rider?.isOnline, loadRequests]);

  usePolling(loadRequests, 8_000, active === null && rider?.isOnline);
  // Picks up admin reassignment of the active delivery.
  usePolling(loadActive, 20_000, Boolean(active));

  const finished = () => {
    setActive(null);
    setJustDelivered(true);
    refreshRider().catch(() => {});
    setTimeout(() => setJustDelivered(false), 6000);
  };

  if (active === undefined) return <Skeleton className="h-80" />;

  if (active) {
    return (
      <ActiveDelivery
        delivery={active}
        onChange={setActive}
        onFinished={finished}
      />
    );
  }

  return (
    <div className="space-y-4">
      {justDelivered && (
        <div className="card flex items-center gap-3 border-brand-200 bg-brand-50 p-4 text-brand-900">
          <PartyPopper className="size-6 text-brand-600" />
          <p className="text-sm font-semibold">Great job! Your earnings have been updated.</p>
        </div>
      )}

      {!rider.isOnline ? (
        <div className="card">
          <EmptyState icon={Power} title="You’re offline" message="Go online to start receiving delivery requests near you." action={<OnlineSwitch />} />
        </div>
      ) : (
        <>
          <div className="flex items-end justify-between">
            <div>
              <h1 className="text-xl font-bold">Delivery requests</h1>
              <p className="text-sm text-ink-500">Pickups in {rider.servicePincodes.join(', ')}</p>
            </div>
            <span className="flex items-center gap-1.5 text-xs font-medium text-brand-700">
              <span className="size-2 animate-pulse rounded-full bg-brand-500" /> Live
            </span>
          </div>
          {requests === null ? (
            <Skeleton className="h-64" />
          ) : requests.items.length === 0 ? (
            <div className="card">
              <EmptyState icon={Bike} title="No requests right now" message="Stay online — new pickups appear here automatically." />
            </div>
          ) : (
            requests.items.map((r) => (
              <RequestCard
                key={r.id}
                request={r}
                onAccepted={(d) => {
                  setActive(d);
                  refreshRider().catch(() => {});
                }}
                onHidden={(id) => setRequests((prev) => ({ ...prev, items: prev.items.filter((x) => x.id !== id) }))}
              />
            ))
          )}
          {requests?.items.length > 0 && (
            <Button variant="ghost" block onClick={loadRequests}>Refresh</Button>
          )}
        </>
      )}
    </div>
  );
}
