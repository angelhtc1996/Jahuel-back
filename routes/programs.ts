import { Router } from "express";
import {
  createProgram,
  deleteProgram,
  getAllPrograms,
  getAvailablePrograms,
  updateProgram,
} from "../controllers/program";
import { authMiddleware } from "../middlewares/auth";

const router = Router();

router.get("/", getAvailablePrograms);
router.get("/all", [authMiddleware], getAllPrograms);
router.post("/", [authMiddleware], createProgram);
router.put("/:id", [authMiddleware], updateProgram);
router.delete("/:id", [authMiddleware], deleteProgram);

export default router;
