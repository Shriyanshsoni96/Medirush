import { business } from '../config/business.js';
import { expireStaleOffers } from '../services/dispatch.service.js';
import { expireUnpaidOrders } from '../services/order.service.js';

/**
 * In-process background jobs (no extra infrastructure in v1). Each job is idempotent and
 * uses guarded writes, so overlapping runs or several server instances are harmless.
 */
const JOBS = [
  ['expirePharmacyOffers', expireStaleOffers],
  ['expireUnpaidOrders', expireUnpaidOrders],
];

export function startJobs({ intervalMs = business.jobIntervalSec * 1000, log = console } = {}) {
  let running = false;

  const tick = async () => {
    if (running) return; // never overlap within one process
    running = true;
    try {
      for (const [name, job] of JOBS) {
        try {
          const n = await job();
          if (n) log.info?.(`[jobs] ${name}: ${n} processed`);
        } catch (err) {
          log.error?.(`[jobs] ${name} failed:`, err);
        }
      }
    } finally {
      running = false;
    }
  };

  const timer = setInterval(tick, intervalMs);
  timer.unref();
  tick();
  return () => clearInterval(timer);
}
