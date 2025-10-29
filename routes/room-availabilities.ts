import { Router } from "express";
import {
  getRoomAvailabilities,
  getRoomAvailability,
  updateRoomAvailability,
  updateRoomImage,
} from "../controllers/room-availabilities";
import { authMiddleware } from "../middlewares/auth";

const router = Router();

router.get("/", [authMiddleware], getRoomAvailabilities);
router.get("/:date", [authMiddleware], getRoomAvailability);
router.post("/", [authMiddleware], updateRoomAvailability);
router.post("/update", [authMiddleware], updateRoomImage);

export default router;
