import { Router } from "express";
import {
  getReport,
  sendFailedAndPendingPurchaseDetails,
} from "../controllers/report";
import { authMiddleware } from "../middlewares/auth";

const router = Router();

router.post("/getReport", [authMiddleware], getReport);
router.post("/FailedandPending", sendFailedAndPendingPurchaseDetails);

export default router;
