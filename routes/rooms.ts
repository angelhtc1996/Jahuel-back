import { Router } from 'express';
import { getRooms, getAvailableRoomsByProgram } from '../controllers/room';

const router = Router();

router.get('/', getRooms);
router.get('/:id', getAvailableRoomsByProgram)

export default router;