import Redis from 'ioredis';
import logger from '../logger';

const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  retryStrategy: (times) => {
    const delay = Math.min(times * 200, 3000);
    logger.warn(`Redis retry attempt ${times}, retrying in ${delay}ms`);
    return delay;
  },
  maxRetriesPerRequest: 3,
});

redis.on('connect', () => logger.info('Redis connected successfully'));
redis.on('error', (err) => logger.error('Redis connection error', { error: err.message }));
redis.on('reconnecting', () => logger.warn('Redis reconnecting...'));

export default redis;

const REDIS_TTL_SECONDS = 300; // 5-minute cache

export async function saveHotelsToRedis(city: string, hotels: import('../types').Hotel[]): Promise<void> {
  const dataKey = `hotels:${city.toLowerCase()}:data`;
  const priceKey = `hotels:${city.toLowerCase()}:prices`;

  const pipeline = redis.pipeline();
  pipeline.del(dataKey, priceKey);

  for (const hotel of hotels) {
    // Hash: hotelName → JSON blob (for full data retrieval)
    pipeline.hset(dataKey, hotel.name, JSON.stringify(hotel));
    // Sorted set: score=price, member=hotelName (for range queries)
    pipeline.zadd(priceKey, hotel.price, hotel.name);
  }

  pipeline.expire(dataKey, REDIS_TTL_SECONDS);
  pipeline.expire(priceKey, REDIS_TTL_SECONDS);

  await pipeline.exec();
  logger.info(`Saved ${hotels.length} hotels to Redis`, { city });
}

export async function getHotelsFromRedis(
  city: string,
  minPrice?: number,
  maxPrice?: number
): Promise<import('../types').Hotel[] | null> {
  const dataKey = `hotels:${city.toLowerCase()}:data`;
  const priceKey = `hotels:${city.toLowerCase()}:prices`;

  const exists = await redis.exists(dataKey);
  if (!exists) return null;

  let hotelNames: string[];

  if (minPrice !== undefined || maxPrice !== undefined) {
    // Use Redis sorted set range query for price filtering
    const min = minPrice ?? 0;
    const max = maxPrice ?? '+inf';
    hotelNames = await redis.zrangebyscore(priceKey, min, max);
    logger.info('Redis price-range query executed', { city, min, max, results: hotelNames.length });
  } else {
    hotelNames = await redis.hkeys(dataKey);
  }

  if (hotelNames.length === 0) return [];

  const pipeline = redis.pipeline();
  for (const name of hotelNames) {
    pipeline.hget(dataKey, name);
  }

  const results = await pipeline.exec();
  const hotels: import('../types').Hotel[] = [];

  for (const result of results ?? []) {
    const [err, val] = result;
    if (!err && val) {
      hotels.push(JSON.parse(val as string));
    }
  }

  return hotels.sort((a, b) => a.price - b.price);
}
