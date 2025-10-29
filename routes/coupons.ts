import { Router } from "express";
import { createCoupon, deleteCoupon, getCouponByCode, getCoupons, updateCoupon } from "../controllers/coupon";
import { authMiddleware } from "../middlewares/auth";

const router = Router();

router.get('/:code', getCouponByCode);
router.get('/', [authMiddleware], getCoupons);
router.post('/', [authMiddleware], createCoupon);
router.put('/:id', [authMiddleware], updateCoupon);
router.delete('/:id', [authMiddleware], deleteCoupon);

export default router;
