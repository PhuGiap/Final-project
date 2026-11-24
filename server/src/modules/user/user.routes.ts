import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import {
  changePassword,
  getMe,
  updateMe,
} from "./user.controller";

const router = Router();

router.use(requireAuth);

router.get("/me", getMe);
router.patch("/me", updateMe);
router.patch("/me/password", changePassword);

export default router;