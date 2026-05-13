import { Router, Request, Response } from 'express';
import axios from 'axios';
import redis from '../services/redis';
import logger from '../logger';

const router = Router();

async function checkSupplier(name: string, url: string): Promise<{ status: string; latencyMs: number }> {
  const start = Date.now();
  try {
    await axios.get(url, { timeout: 3000 });
    return { status: 'healthy', latencyMs: Date.now() - start };
  } catch (err: any) {
    logger.warn(`${name} health check failed`, { error: err.message });
    return { status: 'unhealthy', latencyMs: Date.now() - start };
  }
}

async function checkRedis(): Promise<{ status: string }> {
  try {
    await redis.ping();
    return { status: 'healthy' };
  } catch {
    return { status: 'unhealthy' };
  }
}

router.get('/', async (_req: Request, res: Response) => {
  const baseUrl = process.env.SUPPLIER_BASE_URL || 'http://localhost:3000';

  const [supplierA, supplierB, redisStatus] = await Promise.all([
    checkSupplier('Supplier A', `${baseUrl}/supplierA/hotels`),
    checkSupplier('Supplier B', `${baseUrl}/supplierB/hotels`),
    checkRedis(),
  ]);

  const allHealthy =
    supplierA.status === 'healthy' &&
    supplierB.status === 'healthy' &&
    redisStatus.status === 'healthy';

  const payload = {
    status: allHealthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    services: {
      supplierA,
      supplierB,
      redis: redisStatus,
    },
  };

  return res.status(allHealthy ? 200 : 207).json(payload);
});

export default router;
