import { Router, Request, Response } from 'express';
import type { SupplierHotel } from '../types';

const router = Router();

const SUPPLIER_B_HOTELS: SupplierHotel[] = [
  { hotelId: 'b1', name: 'Holtin', price: 5340, city: 'delhi', commissionPct: 20 },
  { hotelId: 'b2', name: 'Taj Mahal', price: 9200, city: 'delhi', commissionPct: 12 },
  { hotelId: 'b3', name: 'Grand Palace', price: 8200, city: 'delhi', commissionPct: 14 },
  { hotelId: 'b4', name: 'The Leela', price: 11500, city: 'mumbai', commissionPct: 16 },
  { hotelId: 'b5', name: 'Marriott', price: 8100, city: 'mumbai', commissionPct: 12 },
  { hotelId: 'b6', name: 'Hyatt Regency', price: 7200, city: 'delhi', commissionPct: 17 },
];

router.get('/hotels', (_req: Request, res: Response) => {
  res.json(SUPPLIER_B_HOTELS);
});

export default router;
