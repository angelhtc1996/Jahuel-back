import { Router } from "express";
import { authenticate, validate } from "../controllers/users";

const router = Router();

router.post('/auth', authenticate);
router.post('/validate', validate);

export default router;