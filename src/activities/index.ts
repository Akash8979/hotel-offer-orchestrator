import axios from 'axios';
import { Context } from '@temporalio/activity';
import { saveHotelsToRedis } from '../services/redis';
import logger from '../logger';
import type { Hotel, SupplierHotel } from '../types';

const SUPPLIER_BASE_URL = process.env.SUPPLIER_BASE_URL || 'http://localhost:3000';

export async function fetchSupplierA(city: string): Promise<Hotel[]> {
  const activityInfo = Context.current().info;
  logger.info('Fetching from Supplier A', {
    city,
    attempt: activityInfo.attempt,
    workflowId: activityInfo.workflowExecution?.workflowId,
  });

  try {
    const { data } = await axios.get<SupplierHotel[]>(`${SUPPLIER_BASE_URL}/supplierA/hotels`, {
      timeout: 5000,
    });

    const filtered = data
      .filter((h) => h.city.toLowerCase() === city.toLowerCase())
      .map((h): Hotel => ({
        name: h.name,
        price: h.price,
        supplier: 'Supplier A',
        commissionPct: h.commissionPct,
      }));

    logger.info('Supplier A responded', { city, count: filtered.length });
    return filtered;
  } catch (err: any) {
    logger.error('Supplier A fetch failed', { city, error: err.message });
    // Return empty array so the workflow can still proceed with Supplier B data
    return [];
  }
}

export async function fetchSupplierB(city: string): Promise<Hotel[]> {
  const activityInfo = Context.current().info;
  logger.info('Fetching from Supplier B', {
    city,
    attempt: activityInfo.attempt,
    workflowId: activityInfo.workflowExecution?.workflowId,
  });

  try {
    const { data } = await axios.get<SupplierHotel[]>(`${SUPPLIER_BASE_URL}/supplierB/hotels`, {
      timeout: 5000,
    });

    const filtered = data
      .filter((h) => h.city.toLowerCase() === city.toLowerCase())
      .map((h): Hotel => ({
        name: h.name,
        price: h.price,
        supplier: 'Supplier B',
        commissionPct: h.commissionPct,
      }));

    logger.info('Supplier B responded', { city, count: filtered.length });
    return filtered;
  } catch (err: any) {
    logger.error('Supplier B fetch failed', { city, error: err.message });
    return [];
  }
}

export async function persistHotelsToRedis(city: string, hotels: Hotel[]): Promise<void> {
  logger.info('Persisting hotels to Redis', { city, count: hotels.length });
  await saveHotelsToRedis(city, hotels);
}
