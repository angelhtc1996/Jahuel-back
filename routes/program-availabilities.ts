import { Router } from "express";
import { authMiddleware } from "../middlewares/auth";
import { createProgramAvailabilities, deleteProgramAvailability, getAllProgramAvailabilities, getProgramAvailabilitiesByProgramId, updateProgramAvailabilitie } from "../controllers/program-availabilities";

const router = Router();

router.get('/', [authMiddleware], getAllProgramAvailabilities);
router.get('/:id', [authMiddleware], getProgramAvailabilitiesByProgramId);
router.post('/', [authMiddleware], createProgramAvailabilities);
router.put('/:id', [authMiddleware], updateProgramAvailabilitie);
router.delete('/:id', [authMiddleware], deleteProgramAvailability);

export default router;