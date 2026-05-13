import { proxyActivities, log } from '@temporalio/workflow';
import type * as activities from '../activities';
import type { Hotel } from '../types';

const { fetchSupplierA, fetchSupplierB, persistHotelsToRedis } = proxyActivities<typeof activities>({
  startToCloseTimeout: '15s',
  retry: {
    maximumAttempts: 3,
    initialInterval: '1s',
    backoffCoefficient: 2,
    maximumInterval: '10s',
  },
});

export async function hotelSearchWorkflow(city: string): Promise<Hotel[]> {
  log.info('Starting hotel search workflow', { city });

  // Call both suppliers in parallel
  const [hotelsA, hotelsB] = await Promise.all([
    fetchSupplierA(city),
    fetchSupplierB(city),
  ]);

  log.info('Received supplier responses', {
    city,
    supplierACount: hotelsA.length,
    supplierBCount: hotelsB.length,
  });

  // Deduplicate: keep the cheapest offer per hotel name
  const hotelMap = new Map<string, Hotel>();

  for (const hotel of [...hotelsA, ...hotelsB]) {
    const existing = hotelMap.get(hotel.name);
    if (!existing || hotel.price < existing.price) {
      hotelMap.set(hotel.name, hotel);
    }
  }

  const deduplicated = Array.from(hotelMap.values()).sort((a, b) => a.price - b.price);

  log.info('Deduplication complete', { city, finalCount: deduplicated.length });

  // Persist to Redis for caching and price-range queries
  await persistHotelsToRedis(city, deduplicated);

  return deduplicated;
}
