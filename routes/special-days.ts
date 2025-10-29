import { Router } from "express";
import { authMiddleware } from "../middlewares/auth";
import { createSpecialDay, deleteSpecialDay, getAllSpecialDays, updateSpecialDay } from "../controllers/special-day";

const router = Router();

router.get('/', [authMiddleware], getAllSpecialDays);
router.post('/', [authMiddleware], createSpecialDay);
router.put('/:id', [authMiddleware], updateSpecialDay);
router.delete('/:id', [authMiddleware], deleteSpecialDay);

export default router;