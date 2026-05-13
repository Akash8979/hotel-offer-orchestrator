import { Router, Request, Response } from 'express';
import { getTemporalClient } from '../temporal/client';
import { getHotelsFromRedis } from '../services/redis';
import { hotelSearchWorkflow } from '../workflows';
import logger from '../logger';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  const city = (req.query.city as string)?.trim().toLowerCase();
  const minPrice = req.query.minPrice ? parseFloat(req.query.minPrice as string) : undefined;
  const maxPrice = req.query.maxPrice ? parseFloat(req.query.maxPrice as string) : undefined;

  if (!city) {
    return res.status(400).json({ error: 'Query parameter "city" is required' });
  }

  if (
    (minPrice !== undefined && isNaN(minPrice)) ||
    (maxPrice !== undefined && isNaN(maxPrice))
  ) {
    return res.status(400).json({ error: 'minPrice and maxPrice must be valid numbers' });
  }

  logger.info('Hotel search request received', { city, minPrice, maxPrice });

  try {
    // Try Redis cache first
    const cached = await getHotelsFromRedis(city, minPrice, maxPrice);
    if (cached !== null) {
      logger.info('Serving from Redis cache', { city, count: cached.length });
      return res.json(cached);
    }

    // Cache miss — run Temporal workflow
    logger.info('Cache miss, starting Temporal workflow', { city });
    const client = await getTemporalClient();

    const workflowId = `hotel-search-${city}-${Date.now()}`;
    const result = await client.workflow.execute(hotelSearchWorkflow, {
      taskQueue: 'hotel-offers',
      workflowId,
      args: [city],
    });

    // If price filter was requested, re-query from Redis (data was just saved by workflow)
    if (minPrice !== undefined || maxPrice !== undefined) {
      const filtered = await getHotelsFromRedis(city, minPrice, maxPrice);
      return res.json(filtered ?? []);
    }

    return res.json(result);
  } catch (err: any) {
    logger.error('Hotel search failed', { city, error: err.message, stack: err.stack });
    return res.status(500).json({ error: 'Failed to fetch hotel offers. Please try again.' });
  }
});

export default router;
