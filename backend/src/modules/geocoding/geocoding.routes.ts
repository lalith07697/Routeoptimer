import { Router } from 'express';
import { search, convert } from './geocoding.controller';

const router = Router();
router.get('/search', search);
router.post('/convert', convert);

export default router;
