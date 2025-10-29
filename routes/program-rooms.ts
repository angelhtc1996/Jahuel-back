import { Router } from "express";
import {
  createProgramRoom,
  deleteProgramRoom,
  getProgramRoomsById,
  updateProgramRoom,
} from "../controllers/program-rooms";
import { authMiddleware } from "../middlewares/auth";

const router = Router();

router.get("/program/:programId", [authMiddleware], getProgramRoomsById);
router.post("/", [authMiddleware], createProgramRoom);
router.put("/", [authMiddleware], updateProgramRoom);
router.delete("/", [authMiddleware], deleteProgramRoom);

export default router;
