import { Router } from 'express';
import { getAvailabilities } from '../controllers/availability';

const router = Router();

router.get('/', getAvailabilities);

export default router;