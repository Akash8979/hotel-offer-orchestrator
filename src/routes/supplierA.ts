import { Router, Request, Response } from 'express';
import type { SupplierHotel } from '../types';

const router = Router();

const SUPPLIER_A_HOTELS: SupplierHotel[] = [
  { hotelId: 'a1', name: 'Holtin', price: 6000, city: 'delhi', commissionPct: 10 },
  { hotelId: 'a2', name: 'Radison', price: 5900, city: 'delhi', commissionPct: 13 },
  { hotelId: 'a3', name: 'Grand Palace', price: 8500, city: 'delhi', commissionPct: 15 },
  { hotelId: 'a4', name: 'The Leela', price: 12000, city: 'mumbai', commissionPct: 18 },
  { hotelId: 'a5', name: 'Marriott', price: 7800, city: 'mumbai', commissionPct: 11 },
  { hotelId: 'a6', name: 'ITC Maurya', price: 9500, city: 'delhi', commissionPct: 14 },
];

router.get('/hotels', (_req: Request, res: Response) => {
  res.json(SUPPLIER_A_HOTELS);
});

export default router;
