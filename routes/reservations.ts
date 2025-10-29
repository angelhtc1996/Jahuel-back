import { Router } from "express";
import {
  checkTransactionStatusWithCallback,
  createReservation,
  getQueueStats,
  getReservations,
  reSendPdf,
  validateReservation,
} from "../controllers/reservation";
import { authMiddleware } from "../middlewares/auth";

const router = Router();

router.get("/", [authMiddleware], getReservations);
router.post("/create", createReservation);
router.post("/validate", validateReservation);
router.post("/resend", reSendPdf);
router.post("/check-transaction", checkTransactionStatusWithCallback);
router.get("/get-status", getQueueStats);

export default router;
