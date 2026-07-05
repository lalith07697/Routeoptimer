import { Request, Response } from 'express';
import { asyncHandler } from '../../middleware/error.handler';
import { geocodeAddress, searchAddresses } from './geocoding.service';

// GET /api/geocode/search?q=...
export const search = asyncHandler(async (req: Request, res: Response) => {
  const { q } = req.query;
  if (!q || typeof q !== 'string') {
    return res.json({ success: true, data: [] });
  }
  const results = await searchAddresses(q);
  res.json({ success: true, data: results });
});

// POST /api/geocode/convert
export const convert = asyncHandler(async (req: Request, res: Response) => {
  const { address } = req.body;
  if (!address) {
    return res.status(400).json({ success: false, message: 'Address is required' });
  }
  const result = await geocodeAddress(address);
  res.json({ success: true, data: result });
});
