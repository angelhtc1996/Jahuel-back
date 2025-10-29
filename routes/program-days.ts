import { Router } from "express";
import { createProgramDay, getProgramDaysByProgramId, updateProgramDay } from "../controllers/program-days";
import { authMiddleware } from "../middlewares/auth";

const router = Router();

router.get('/program/:programId', [authMiddleware], getProgramDaysByProgramId);
router.put('/', [authMiddleware], updateProgramDay);
router.post('/', [authMiddleware], createProgramDay);

export default router;